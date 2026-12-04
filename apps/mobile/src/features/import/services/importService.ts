import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  cleanBookTitle,
  fetchCanonicalBookMetadata,
  isUsableBookAuthor,
  markMetadataBookIdChecked,
} from "../../book-detail/services/openLibraryService";
import {
  getExistingFileHashes,
  insertBookIntoDb,
  type BookFormat,
} from "../../library/services/libraryDb";
import { extractBookMetadataFromStoredFile } from "./bookMetadata";

interface PreparedBookFile {
  id: string;
  title: string;
  format: BookFormat;
  fileHash: string;
  storedPath: string;
  sourcePath: string;
  fileSize: number;
}

export interface ImportProgress {
  phase: "scanning" | "processing";
  current: number;
  total: number;
  title?: string;
}

export interface ImportSummary {
  cancelled: boolean;
  totalFound: number;
  importedCount: number;
  skippedDuplicateCount: number;
}

interface BooklyAndroidBridge {
  pickFiles: (requestId: string) => void;
  pickFolder: (requestId: string) => void;
  downloadUrl?: (requestId: string, rawUrl: string) => void;
}

interface AndroidPickerPayload {
  requestId: string;
  cancelled: boolean;
  paths: string[];
  batchDir?: string;
  error?: string;
}

declare global {
  interface Window {
    __BOOKLY_ANDROID__?: BooklyAndroidBridge;
    __booklyOnAndroidPickerResult?: (rawJson: string) => void;
  }
}

const pendingAndroidPickers = new Map<
  string,
  {
    resolve: (payload: AndroidPickerPayload) => void;
    reject: (err: Error) => void;
  }
>();

function ensureAndroidCallbackInstalled(): void {
  if (typeof window === "undefined") return;
  if (window.__booklyOnAndroidPickerResult) return;

  window.__booklyOnAndroidPickerResult = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as AndroidPickerPayload;
      const entry = pendingAndroidPickers.get(parsed.requestId);
      if (!entry) return;
      pendingAndroidPickers.delete(parsed.requestId);

      if (parsed.error) {
        entry.reject(new Error(parsed.error));
      } else {
        entry.resolve(parsed);
      }
    } catch {
      // Ignore malformed bridge callback
    }
  };
}

function getAndroidBridge(): BooklyAndroidBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = window.__BOOKLY_ANDROID__;
  if (
    bridge &&
    typeof bridge.pickFiles === "function" &&
    typeof bridge.pickFolder === "function"
  ) {
    ensureAndroidCallbackInstalled();
    return bridge;
  }
  return null;
}

function invokeAndroidPicker(
  mode: "files" | "folder"
): Promise<AndroidPickerPayload> {
  const bridge = getAndroidBridge();
  if (!bridge) {
    return Promise.reject(new Error("Android picker bridge is unavailable."));
  }

  const requestId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `pick-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return new Promise<AndroidPickerPayload>((resolve, reject) => {
    pendingAndroidPickers.set(requestId, { resolve, reject });
    try {
      if (mode === "files") {
        bridge.pickFiles(requestId);
      } else {
        bridge.pickFolder(requestId);
      }
    } catch (err) {
      pendingAndroidPickers.delete(requestId);
      reject(
        err instanceof Error ? err : new Error("Failed to open device picker.")
      );
    }
  });
}

function invokeAndroidDownloadUrl(url: string): Promise<AndroidPickerPayload> {
  const bridge = getAndroidBridge();
  if (!bridge || typeof bridge.downloadUrl !== "function") {
    return Promise.reject(
      new Error("Android URL downloader bridge is unavailable.")
    );
  }

  const downloadFn = bridge.downloadUrl.bind(bridge);
  const requestId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return new Promise<AndroidPickerPayload>((resolve, reject) => {
    pendingAndroidPickers.set(requestId, { resolve, reject });
    try {
      downloadFn(requestId, url);
    } catch (err) {
      pendingAndroidPickers.delete(requestId);
      reject(
        err instanceof Error ? err : new Error("Failed to start URL download.")
      );
    }
  });
}

async function persistPreparedBooks(
  prepared: PreparedBookFile[],
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportSummary> {
  if (prepared.length === 0) {
    return {
      cancelled: false,
      totalFound: 0,
      importedCount: 0,
      skippedDuplicateCount: 0,
    };
  }

  const existingHashes = await getExistingFileHashes(
    prepared.map((item) => item.fileHash)
  );

  const newItems = prepared.filter(
    (item) => !existingHashes.has(item.fileHash)
  );
  const skippedFromCheck = prepared.length - newItems.length;

  let importedCount = 0;
  let skippedOnInsert = 0;
  const baseTimestamp = Date.now();

  for (let i = 0; i < newItems.length; i += 1) {
    const item = newItems[i];
    onProgress?.({
      phase: "processing",
      current: i + 1,
      total: newItems.length,
      title: item.title,
    });

    const metadata = await extractBookMetadataFromStoredFile(
      item.storedPath,
      item.format,
      item.title
    );

    let resolvedTitle = cleanBookTitle(metadata.title || item.title);
    let resolvedAuthor = isUsableBookAuthor(metadata.author)
      ? metadata.author
      : null;

    // Resolve canonical title & author via Open Library + book catalogs immediately for small imports
    if (newItems.length <= 3) {
      try {
        const remote = await fetchCanonicalBookMetadata(
          metadata.title || item.title,
          resolvedAuthor
        );
        if (remote.title) {
          resolvedTitle = remote.title;
        }
        if (remote.author) {
          resolvedAuthor = remote.author;
        }
        if (remote.networkOk && resolvedAuthor) {
          markMetadataBookIdChecked(item.id);
        }
      } catch {
        // Keep cleaned local title/author if offline
      }
    }

    const inserted = await insertBookIntoDb({
      id: item.id,
      title: resolvedTitle,
      author: resolvedAuthor,
      format: item.format,
      fileHash: item.fileHash,
      storedPath: item.storedPath,
      sourcePath: item.sourcePath,
      fileSize: item.fileSize,
      coverData: metadata.coverData,
      totalPages: metadata.totalPages,
      createdAt: baseTimestamp + (newItems.length - i),
    });

    if (inserted) {
      importedCount += 1;
    } else {
      skippedOnInsert += 1;
    }
  }

  return {
    cancelled: false,
    totalFound: prepared.length,
    importedCount,
    skippedDuplicateCount: skippedFromCheck + skippedOnInsert,
  };
}

export async function pickAndImportFiles(
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportSummary> {
  if (getAndroidBridge()) {
    const result = await invokeAndroidPicker("files");
    if (result.cancelled) {
      return {
        cancelled: true,
        totalFound: 0,
        importedCount: 0,
        skippedDuplicateCount: 0,
      };
    }

    if (result.paths.length === 0) {
      return {
        cancelled: false,
        totalFound: 0,
        importedCount: 0,
        skippedDuplicateCount: 0,
      };
    }

    onProgress?.({
      phase: "scanning",
      current: 0,
      total: result.paths.length,
    });

    const prepared = await invoke<PreparedBookFile[]>("prepare_import_files", {
      paths: result.paths,
      batchDir: result.batchDir ?? null,
    });

    return persistPreparedBooks(prepared, onProgress);
  }

  const selected = await open({
    title: "Import books",
    multiple: true,
    filters: [
      {
        name: "Books (PDF, EPUB)",
        extensions: ["pdf", "epub"],
      },
    ],
  });

  if (!selected) {
    return {
      cancelled: true,
      totalFound: 0,
      importedCount: 0,
      skippedDuplicateCount: 0,
    };
  }

  const paths = Array.isArray(selected) ? selected : [selected];
  if (paths.length === 0) {
    return {
      cancelled: true,
      totalFound: 0,
      importedCount: 0,
      skippedDuplicateCount: 0,
    };
  }

  onProgress?.({
    phase: "scanning",
    current: 0,
    total: paths.length,
  });

  const prepared = await invoke<PreparedBookFile[]>("prepare_import_files", {
    paths,
    batchDir: null,
  });

  return persistPreparedBooks(prepared, onProgress);
}

export async function pickAndImportFolder(
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportSummary> {
  if (getAndroidBridge()) {
    const result = await invokeAndroidPicker("folder");
    if (result.cancelled) {
      return {
        cancelled: true,
        totalFound: 0,
        importedCount: 0,
        skippedDuplicateCount: 0,
      };
    }

    if (result.paths.length === 0) {
      return {
        cancelled: false,
        totalFound: 0,
        importedCount: 0,
        skippedDuplicateCount: 0,
      };
    }

    onProgress?.({
      phase: "scanning",
      current: 0,
      total: result.paths.length,
    });

    const prepared = await invoke<PreparedBookFile[]>("prepare_import_files", {
      paths: result.paths,
      batchDir: result.batchDir ?? null,
    });

    return persistPreparedBooks(prepared, onProgress);
  }

  const selectedFolder = await open({
    title: "Select folder with books",
    directory: true,
    multiple: false,
    recursive: true,
  });

  if (!selectedFolder || Array.isArray(selectedFolder)) {
    return {
      cancelled: true,
      totalFound: 0,
      importedCount: 0,
      skippedDuplicateCount: 0,
    };
  }

  onProgress?.({
    phase: "scanning",
    current: 0,
    total: 0,
  });

  const prepared = await invoke<PreparedBookFile[]>("prepare_import_folder", {
    folderPath: selectedFolder,
  });

  return persistPreparedBooks(prepared, onProgress);
}

export async function importBookFromUrl(
  url: string,
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportSummary> {
  onProgress?.({
    phase: "scanning",
    current: 0,
    total: 1,
  });

  const bridge = getAndroidBridge();
  if (bridge && typeof bridge.downloadUrl === "function") {
    const result = await invokeAndroidDownloadUrl(url);
    if (result.paths.length === 0) {
      return {
        cancelled: false,
        totalFound: 0,
        importedCount: 0,
        skippedDuplicateCount: 0,
      };
    }

    const prepared = await invoke<PreparedBookFile[]>("prepare_import_files", {
      paths: result.paths,
      batchDir: result.batchDir ?? null,
      sourceOverride: url.trim(),
    });

    return persistPreparedBooks(prepared, onProgress);
  }

  const prepared = await invoke<PreparedBookFile>("prepare_import_url", {
    url,
  });

  return persistPreparedBooks([prepared], onProgress);
}
