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
  });

  return persistPreparedBooks(prepared, onProgress);
}

export async function pickAndImportFolder(
  onProgress?: (progress: ImportProgress) => void
): Promise<ImportSummary> {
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

  const prepared = await invoke<PreparedBookFile>("prepare_import_url", {
    url,
  });

  return persistPreparedBooks([prepared], onProgress);
}
