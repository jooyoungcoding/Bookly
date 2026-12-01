import { invoke } from "@tauri-apps/api/core";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
} from "pdfjs-dist";
import type { TocItem } from "../types/reader.types";

type PdfJsModule = typeof import("pdfjs-dist");

let pdfJsPromise: Promise<PdfJsModule> | null = null;

export function getPdfJsModule(): Promise<PdfJsModule> {
  if (!pdfJsPromise) {
    pdfJsPromise = Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]).then(([pdfjs, workerModule]) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
      return pdfjs;
    });
  }
  return pdfJsPromise;
}

export function warmPdfJsEngine(): void {
  void getPdfJsModule();
}

export function normalizeBookBytes(raw: unknown): ArrayBuffer {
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

export interface LoadedPdfCore {
  pdf: PDFDocumentProxy;
  loadingTask: PDFDocumentLoadingTask;
  totalPages: number;
}

export interface LoadedPdfBook extends LoadedPdfCore {
  pageAspectRatio: number;
  toc: TocItem[];
}

interface RawOutlineNode {
  title: string;
  dest: string | Array<unknown> | null;
  items?: RawOutlineNode[];
}

interface ResolvedOutlineTree {
  title: string;
  page: number | null;
  level: number;
  children: ResolvedOutlineTree[];
}

async function resolveDestinationPage(
  pdf: PDFDocumentProxy,
  dest: string | Array<unknown> | null
): Promise<number | null> {
  if (!dest) return null;

  try {
    let explicitDest: Array<unknown> | null = null;
    if (typeof dest === "string") {
      explicitDest = await pdf.getDestination(dest);
    } else if (Array.isArray(dest)) {
      explicitDest = dest;
    }

    if (!explicitDest || explicitDest.length === 0) {
      return null;
    }

    const target = explicitDest[0];
    if (typeof target === "number" && Number.isFinite(target)) {
      return Math.max(1, Math.min(pdf.numPages, target + 1));
    }

    if (
      target &&
      typeof target === "object" &&
      "num" in target &&
      typeof (target as { num: unknown }).num === "number"
    ) {
      const pageIndex = await pdf.getPageIndex(
        target as { num: number; gen: number }
      );
      return Math.max(1, Math.min(pdf.numPages, pageIndex + 1));
    }
  } catch {
    return null;
  }

  return null;
}

async function resolveOutlineParallel(
  pdf: PDFDocumentProxy,
  nodes: RawOutlineNode[],
  level: number
): Promise<ResolvedOutlineTree[]> {
  return Promise.all(
    nodes.map(async (node) => {
      const cleanTitle = (node.title ?? "").replace(/\s+/g, " ").trim();
      const [page, children] = await Promise.all([
        cleanTitle.length > 0
          ? resolveDestinationPage(pdf, node.dest)
          : Promise.resolve(null),
        Array.isArray(node.items) && node.items.length > 0
          ? resolveOutlineParallel(pdf, node.items, level + 1)
          : Promise.resolve([]),
      ]);

      return {
        title: cleanTitle,
        page,
        level: Math.min(level, 3),
        children,
      };
    })
  );
}

function collectResolvedTree(
  trees: ResolvedOutlineTree[],
  acc: TocItem[]
): void {
  for (const item of trees) {
    if (item.title.length > 0 && item.page !== null) {
      acc.push({
        id: `toc-${item.level}-${acc.length}-${item.page}`,
        title: item.title,
        page: item.page,
        level: item.level,
      });
    }
    if (item.children.length > 0) {
      collectResolvedTree(item.children, acc);
    }
  }
}

function buildFallbackToc(totalPages: number): TocItem[] {
  if (totalPages <= 0) return [];
  if (totalPages <= 15) {
    return Array.from({ length: totalPages }, (_, idx) => ({
      id: `fallback-page-${idx + 1}`,
      title: idx === 0 ? "Cover" : `Page ${idx + 1}`,
      page: idx + 1,
      level: 0,
    }));
  }

  const items: TocItem[] = [
    {
      id: "fallback-cover",
      title: "Cover",
      page: 1,
      level: 0,
    },
  ];

  const step = totalPages > 200 ? 20 : 10;
  for (let page = 2; page <= totalPages; page += step) {
    items.push({
      id: `fallback-p-${page}`,
      title: `Page ${page}`,
      page,
      level: 0,
    });
  }

  return items;
}

export async function extractPdfToc(pdf: PDFDocumentProxy): Promise<TocItem[]> {
  try {
    const outline = (await pdf.getOutline()) as RawOutlineNode[] | null;
    if (outline && outline.length > 0) {
      const resolvedTree = await resolveOutlineParallel(pdf, outline, 0);
      const flattened: TocItem[] = [];
      collectResolvedTree(resolvedTree, flattened);
      if (flattened.length > 0) {
        return flattened;
      }
    }
  } catch {
    // Ignore malformed PDF outline streams and use fallback
  }

  return buildFallbackToc(pdf.numPages);
}

export async function loadPdfCoreFromStoredPath(
  storedPath: string
): Promise<LoadedPdfCore> {
  const [raw, { getDocument }] = await Promise.all([
    invoke<unknown>("read_book_bytes", { storedPath }),
    getPdfJsModule(),
  ]);

  const buffer = normalizeBookBytes(raw);
  const loadingTask = getDocument({
    data: new Uint8Array(buffer),
  });
  const pdf = await loadingTask.promise;

  return {
    pdf,
    loadingTask,
    totalPages: pdf.numPages,
  };
}

export async function loadPdfBookFromStoredPath(
  storedPath: string
): Promise<LoadedPdfBook> {
  const core = await loadPdfCoreFromStoredPath(storedPath);
  const samplePageIndex = core.totalPages >= 2 ? 2 : 1;

  const [pageAspectRatio, toc] = await Promise.all([
    core.pdf
      .getPage(samplePageIndex)
      .then((p) => {
        const vp = p.getViewport({ scale: 1 });
        return vp.width > 0 && vp.height > 0 ? vp.width / vp.height : 0.68;
      })
      .catch(() => 0.68),
    extractPdfToc(core.pdf),
  ]);

  return {
    ...core,
    pageAspectRatio,
    toc,
  };
}
