import { invoke } from "@tauri-apps/api/core";
import {
  cleanBookTitle,
  isUsableBookAuthor,
} from "../../book-detail/services/openLibraryService";
import type { BookFormat } from "../../library/services/libraryDb";

let pdfWorkerConfigured = false;

async function loadPdfJs() {
  const [pdfjs, workerModule] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  if (!pdfWorkerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    pdfWorkerConfigured = true;
  }
  return pdfjs;
}

export interface ExtractedBookMetadata {
  title: string;
  author: string | null;
  coverData: string | null;
  totalPages: number | null;
}

const TARGET_COVER_WIDTH = 360;
const JPEG_QUALITY = 0.84;

function normalizeBuffer(raw: unknown): ArrayBuffer {
  if (raw instanceof ArrayBuffer) {
    return raw;
  }
  if (ArrayBuffer.isView(raw)) {
    const view = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    const copy = new Uint8Array(view.byteLength);
    copy.set(view);
    return copy.buffer;
  }
  if (Array.isArray(raw)) {
    return new Uint8Array(raw).buffer;
  }
  throw new Error("Unsupported binary payload returned from read_book_bytes");
}

function isUsableMetadataTitle(candidate: unknown): candidate is string {
  if (typeof candidate !== "string") return false;
  const trimmed = candidate.trim();
  if (trimmed.length < 2) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower === "untitled" ||
    lower.startsWith("microsoft word -") ||
    lower.endsWith(".pdf") ||
    lower.endsWith(".epub") ||
    lower.endsWith(".doc") ||
    lower.endsWith(".docx")
  ) {
    return false;
  }
  return true;
}

function cleanMetadataText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return isUsableBookAuthor(cleaned) ? cleaned : null;
}

async function renderImageUrlToDataUrl(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const naturalWidth = img.naturalWidth || TARGET_COVER_WIDTH;
        const naturalHeight =
          img.naturalHeight || Math.round(TARGET_COVER_WIDTH * 1.45);
        const scale = Math.min(
          1,
          TARGET_COVER_WIDTH / Math.max(naturalWidth, 1)
        );
        const width = Math.max(1, Math.round(naturalWidth * scale));
        const height = Math.max(1, Math.round(naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function extractPdfDetails(
  buffer: ArrayBuffer,
  fallbackTitle: string
): Promise<ExtractedBookMetadata> {
  const { getDocument } = await loadPdfJs();
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
  });
  const pdf = await loadingTask.promise;

  try {
    const totalPages = pdf.numPages || null;
    let title = cleanBookTitle(fallbackTitle);
    let author: string | null = null;

    try {
      const meta = await pdf.getMetadata();
      const info = meta?.info as Record<string, unknown> | undefined;
      if (info) {
        if (isUsableMetadataTitle(info.Title)) {
          title = cleanBookTitle(info.Title.replace(/\s+/g, " ").trim());
        }
        author = cleanMetadataText(info.Author);
      }
    } catch {
      // Keep fallback title when PDF metadata stream is malformed
    }

    let coverData: string | null = null;
    try {
      const page = await pdf.getPage(1);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(
        2,
        TARGET_COVER_WIDTH / Math.max(baseViewport.width, 1)
      );
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({
          canvasContext: ctx,
          canvas,
          viewport,
        }).promise;
        coverData = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
      }
      page.cleanup();
    } catch {
      // Fallback to typographic cover if page 1 fails to render
    }

    return {
      title,
      author,
      coverData,
      totalPages,
    };
  } finally {
    await loadingTask.destroy();
  }
}

async function extractEpubDetails(
  buffer: ArrayBuffer,
  fallbackTitle: string
): Promise<ExtractedBookMetadata> {
  const { default: ePub } = await import("epubjs");
  const book = ePub(buffer.slice(0));

  try {
    await book.ready;

    let title = cleanBookTitle(fallbackTitle);
    let author: string | null = null;

    try {
      const meta = await book.loaded.metadata;
      if (isUsableMetadataTitle(meta?.title)) {
        title = cleanBookTitle(meta.title.replace(/\s+/g, " ").trim());
      }
      author = cleanMetadataText(meta?.creator);
    } catch {
      // Keep fallback title
    }

    let coverData: string | null = null;
    try {
      const coverBlobUrl = await book.coverUrl();
      if (coverBlobUrl) {
        coverData = await renderImageUrlToDataUrl(coverBlobUrl);
        if (coverBlobUrl.startsWith("blob:")) {
          URL.revokeObjectURL(coverBlobUrl);
        }
      }
    } catch {
      // Fallback to typographic cover when EPUB has no cover asset
    }

    return {
      title,
      author,
      coverData,
      totalPages: null,
    };
  } finally {
    book.destroy();
  }
}

export async function extractBookMetadataFromStoredFile(
  storedPath: string,
  format: BookFormat,
  fallbackTitle: string
): Promise<ExtractedBookMetadata> {
  try {
    const raw = await invoke<unknown>("read_book_bytes", { storedPath });
    const buffer = normalizeBuffer(raw);

    if (format === "pdf") {
      return await extractPdfDetails(buffer, fallbackTitle);
    }
    return await extractEpubDetails(buffer, fallbackTitle);
  } catch {
    return {
      title: fallbackTitle,
      author: null,
      coverData: null,
      totalPages: null,
    };
  }
}
