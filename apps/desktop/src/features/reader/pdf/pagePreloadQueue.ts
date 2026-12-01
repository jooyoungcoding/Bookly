import type { PDFDocumentProxy } from "pdfjs-dist";
import type { ExtractedPageData } from "../types/reader.types";
import {
  extractPdfPageData,
  renderPdfPageBitmap,
} from "./pdfPageExtractor";

export type PreloadPriority = 0 | 1 | 2 | 3;
type TaskKind = "extract" | "bitmap";

interface PreloadTask {
  key: string;
  pageNumber: number;
  kind: TaskKind;
  priority: PreloadPriority;
}

export interface PagePreloadCallbacks {
  hasExtracted: (pageNumber: number) => boolean;
  getExtracted: (pageNumber: number) => ExtractedPageData | undefined;
  onExtracted: (pageNumber: number, data: ExtractedPageData) => void;
  hasBitmap: (pageNumber: number) => boolean;
  onBitmap: (pageNumber: number, blobUrl: string) => void;
  getDefaultAspectRatio: () => number;
}

export class PagePreloadScheduler {
  private pdf: PDFDocumentProxy;
  private callbacks: PagePreloadCallbacks;
  private queue: Map<string, PreloadTask> = new Map();
  private inFlight: Set<string> = new Set();
  private activeExtractCount = 0;
  private activeBitmapCount = 0;
  private focusPage = 1;
  private destroyed = false;
  private pumpScheduled = false;

  constructor(pdf: PDFDocumentProxy, callbacks: PagePreloadCallbacks) {
    this.pdf = pdf;
    this.callbacks = callbacks;
  }

  public destroy(): void {
    this.destroyed = true;
    this.queue.clear();
    this.inFlight.clear();
  }

  public enqueuePages(pageNumbers: number[], priority: PreloadPriority): void {
    if (this.destroyed) return;
    const total = this.pdf.numPages;

    for (const rawPage of pageNumbers) {
      const pageNumber = Math.floor(rawPage);
      if (pageNumber < 1 || pageNumber > total) continue;

      if (!this.callbacks.hasExtracted(pageNumber)) {
        this.upsertTask(pageNumber, "extract", priority);
      } else if (
        this.callbacks.getExtracted(pageNumber)?.hasStructuredText === false &&
        !this.callbacks.hasBitmap(pageNumber)
      ) {
        // Graphical/cover pages still render their PDF canvas bitmap
        this.upsertTask(pageNumber, "bitmap", priority);
      }
    }

    this.schedulePump();
  }

  public updateSlidingWindow(centerPage: number, tocPages: number[]): void {
    if (this.destroyed) return;
    this.focusPage = centerPage;

    for (const task of this.queue.values()) {
      const dist = Math.abs(task.pageNumber - centerPage);
      if (task.priority <= 1 && dist > 18) {
        task.priority = 3;
      }
    }

    const p0Pages: number[] = [];
    for (let d = -2; d <= 3; d += 1) {
      p0Pages.push(centerPage + d);
    }
    this.enqueuePages(p0Pages, 0);

    const p1Pages: number[] = [];
    for (let ahead = 4; ahead <= 16; ahead += 1) {
      p1Pages.push(centerPage + ahead);
    }
    for (let behind = 3; behind <= 8; behind += 1) {
      p1Pages.push(centerPage - behind);
    }
    this.enqueuePages(p1Pages, 1);

    if (tocPages.length > 0) {
      const tocSpreadPages: number[] = [];
      for (const p of tocPages) {
        const evenStart = p <= 1 ? 1 : p % 2 === 0 ? p : p - 1;
        tocSpreadPages.push(evenStart, evenStart + 1);
      }
      this.enqueuePages(tocSpreadPages, 2);
    }

    const allBookPages: number[] = [];
    for (let p = centerPage; p <= this.pdf.numPages; p += 1) {
      allBookPages.push(p);
    }
    for (let p = centerPage - 1; p >= 1; p -= 1) {
      allBookPages.push(p);
    }
    this.enqueuePages(allBookPages, 3);
  }

  private upsertTask(
    pageNumber: number,
    kind: TaskKind,
    priority: PreloadPriority
  ): void {
    const key = `${kind}:${pageNumber}`;
    if (this.inFlight.has(key)) return;

    const existing = this.queue.get(key);
    if (existing) {
      if (priority < existing.priority) {
        existing.priority = priority;
      }
      return;
    }

    this.queue.set(key, {
      key,
      pageNumber,
      kind,
      priority,
    });
  }

  private schedulePump(): void {
    if (this.pumpScheduled || this.destroyed) return;
    this.pumpScheduled = true;
    queueMicrotask(() => {
      this.pumpScheduled = false;
      this.pump();
    });
  }

  private pickNextTask(kind: TaskKind): PreloadTask | null {
    let best: PreloadTask | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (const task of this.queue.values()) {
      if (task.kind !== kind) continue;

      const delta = task.pageNumber - this.focusPage;
      const directionalDistance = delta >= 0 ? delta : Math.abs(delta) * 1.35;
      const score = task.priority * 10000 + directionalDistance;

      if (score < bestScore) {
        bestScore = score;
        best = task;
      }
    }

    return best;
  }

  private pump(): void {
    if (this.destroyed) return;

    const maxConcurrentExtracts = 2;
    const maxConcurrentBitmaps = 1;

    while (this.activeExtractCount < maxConcurrentExtracts) {
      const nextExtract = this.pickNextTask("extract");
      if (!nextExtract) break;

      this.queue.delete(nextExtract.key);
      this.runExtractTask(nextExtract);
    }

    while (this.activeBitmapCount < maxConcurrentBitmaps) {
      const nextBitmap = this.pickNextTask("bitmap");
      if (!nextBitmap) break;

      this.queue.delete(nextBitmap.key);
      this.runBitmapTask(nextBitmap);
    }
  }

  private runExtractTask(task: PreloadTask): void {
    this.inFlight.add(task.key);
    this.activeExtractCount += 1;

    const execute = () => {
      if (this.destroyed) return;
      void extractPdfPageData(this.pdf, task.pageNumber)
        .then((extracted) => {
          if (this.destroyed) return;
          this.callbacks.onExtracted(task.pageNumber, extracted);

          if (
            !extracted.hasStructuredText &&
            !this.callbacks.hasBitmap(task.pageNumber)
          ) {
            this.upsertTask(
              task.pageNumber,
              "bitmap",
              Math.min(task.priority, 1) as PreloadPriority
            );
          }
        })
        .catch(() => {
          if (this.destroyed) return;
          this.callbacks.onExtracted(task.pageNumber, {
            pageNumber: task.pageNumber,
            aspectRatio: this.callbacks.getDefaultAspectRatio(),
            hasStructuredText: false,
            isFullBleedImage: task.pageNumber === 1,
            blocks: [],
          });
          if (!this.callbacks.hasBitmap(task.pageNumber)) {
            this.upsertTask(task.pageNumber, "bitmap", 0);
          }
        })
        .finally(() => {
          this.inFlight.delete(task.key);
          this.activeExtractCount = Math.max(0, this.activeExtractCount - 1);
          this.schedulePump();
        });
    };

    if (task.priority >= 3) {
      window.setTimeout(execute, 4);
    } else {
      execute();
    }
  }

  private runBitmapTask(task: PreloadTask): void {
    this.inFlight.add(task.key);
    this.activeBitmapCount += 1;

    const execute = () => {
      if (this.destroyed) return;
      void renderPdfPageBitmap(this.pdf, task.pageNumber)
        .then((blobUrl) => {
          if (this.destroyed) {
            if (blobUrl.startsWith("blob:")) {
              URL.revokeObjectURL(blobUrl);
            }
            return;
          }
          this.callbacks.onBitmap(task.pageNumber, blobUrl);
        })
        .catch(() => {
          // Ignore transient cancelled render
        })
        .finally(() => {
          this.inFlight.delete(task.key);
          this.activeBitmapCount = Math.max(0, this.activeBitmapCount - 1);
          this.schedulePump();
        });
    };

    if (task.priority >= 2) {
      window.setTimeout(execute, 8);
    } else {
      execute();
    }
  }
}
