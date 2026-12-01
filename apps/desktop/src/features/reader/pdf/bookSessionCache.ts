import type { PDFDocumentLoadingTask } from "pdfjs-dist";
import type { BookRecord } from "../../library/services/libraryDb";
import { loadEpubBookFromStoredPath } from "../epub/epubLoader";
import { buildSpreadForPage } from "../hooks/useSpreadNavigation";
import type {
  ExtractedPageData,
  TocItem,
} from "../types/reader.types";
import { PagePreloadScheduler } from "./pagePreloadQueue";
import {
  extractPdfToc,
  loadPdfCoreFromStoredPath,
  warmPdfJsEngine,
} from "./pdfLoader";
import {
  extractPdfPageData,
  renderPdfPageBitmap,
} from "./pdfPageExtractor";

const MAX_CACHED_BOOK_SESSIONS = 3;
const MAX_BITMAP_CACHE_PER_BOOK = 48;
const SESSION_SCHEMA_VERSION = 3;

export class BookReaderSession {
  public readonly schemaVersion = SESSION_SCHEMA_VERSION;
  public readonly bookId: string;
  public readonly storedPath: string;
  public isReady = false;
  public errorMessage: string | null = null;
  public totalPages: number;
  public pageAspectRatio = 0.68;
  public toc: TocItem[] = [];

  public readonly extractedCache = new Map<number, ExtractedPageData>();
  public readonly bitmapCache = new Map<number, string>();

  private loadingTask: PDFDocumentLoadingTask | null = null;
  private scheduler: PagePreloadScheduler | null = null;
  private initPromise: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private watchedPages = new Set<number>();
  private notifyQueued = false;
  private destroyed = false;

  constructor(book: BookRecord) {
    this.bookId = book.id;
    this.storedPath = book.storedPath;
    this.totalPages = book.totalPages ?? 0;

    // Seed cover image at 0ms from existing library cover thumbnail
    if (book.coverData) {
      this.bitmapCache.set(1, book.coverData);
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getExtractedPage(pageNumber: number): ExtractedPageData | null {
    const data = this.extractedCache.get(pageNumber);
    if (!data) {
      this.watchedPages.add(pageNumber);
      return null;
    }
    return data;
  }

  public getPageBitmap(pageNumber: number): string | null {
    const url = this.bitmapCache.get(pageNumber);
    if (!url || (pageNumber === 1 && !url.startsWith("blob:"))) {
      this.watchedPages.add(pageNumber);
    }
    return url ?? null;
  }

  private emitIfRelevant(changedPage?: number, force = false): void {
    if (this.destroyed) return;
    if (!force && changedPage !== undefined) {
      if (!this.watchedPages.has(changedPage)) {
        return;
      }
      this.watchedPages.delete(changedPage);
    }

    if (this.notifyQueued) return;
    this.notifyQueued = true;
    requestAnimationFrame(() => {
      this.notifyQueued = false;
      if (this.destroyed) return;
      for (const listener of this.listeners) {
        listener();
      }
    });
  }

  private setBitmapLru(pageNumber: number, url: string): void {
    const prev = this.bitmapCache.get(pageNumber);
    if (prev && prev !== url && prev.startsWith("blob:")) {
      URL.revokeObjectURL(prev);
    }
    if (this.bitmapCache.has(pageNumber)) {
      this.bitmapCache.delete(pageNumber);
    }
    this.bitmapCache.set(pageNumber, url);

    while (this.bitmapCache.size > MAX_BITMAP_CACHE_PER_BOOK) {
      const oldestKey = this.bitmapCache.keys().next().value;
      if (typeof oldestKey !== "number") break;
      const evictedUrl = this.bitmapCache.get(oldestKey);
      this.bitmapCache.delete(oldestKey);
      if (evictedUrl && evictedUrl.startsWith("blob:")) {
        URL.revokeObjectURL(evictedUrl);
      }
    }
  }

  public initialize(book: BookRecord, targetPageOverride?: number): Promise<void> {
    if (this.initPromise) {
      if (targetPageOverride !== undefined) {
        this.boostTargetPage(targetPageOverride);
      }
      return this.initPromise;
    }

    this.initPromise = this.runInit(book, targetPageOverride);
    return this.initPromise;
  }

  private async runInit(
    book: BookRecord,
    targetPageOverride?: number
  ): Promise<void> {
    try {
      if (book.format === "pdf") {
        const core = await loadPdfCoreFromStoredPath(book.storedPath);
        if (this.destroyed) {
          await core.loadingTask.destroy();
          return;
        }

        this.loadingTask = core.loadingTask;
        this.totalPages = core.totalPages;

        const desiredStart = targetPageOverride ?? (book.currentPage || 1);
        const startPage = Math.max(
          1,
          Math.min(core.totalPages, desiredStart)
        );
        const firstSpread = buildSpreadForPage(startPage, core.totalPages);
        const initialPages = [
          firstSpread.leftPage,
          ...(firstSpread.rightPage ? [firstSpread.rightPage] : []),
        ];

        // Extract initial visible spread immediately before marking ready so frame 1 has zero spinner
        const initialExtracts = await Promise.all(
          initialPages.map((p) =>
            extractPdfPageData(core.pdf, p).catch(
              (): ExtractedPageData => ({
                pageNumber: p,
                aspectRatio: 0.68,
                hasStructuredText: false,
                isFullBleedImage: p === 1,
                blocks: [],
              })
            )
          )
        );

        if (this.destroyed) return;

        for (const item of initialExtracts) {
          this.extractedCache.set(item.pageNumber, item);
          if (item.aspectRatio > 0) {
            this.pageAspectRatio = item.aspectRatio;
          }
        }

        // Ensure any graphical page in the initial spread (other than seeded Page 1 cover) has its bitmap
        const missingGraphicPages = initialExtracts.filter(
          (item) =>
            !item.hasStructuredText && !this.bitmapCache.has(item.pageNumber)
        );
        if (missingGraphicPages.length > 0) {
          await Promise.all(
            missingGraphicPages.map(async (item) => {
              try {
                const url = await renderPdfPageBitmap(core.pdf, item.pageNumber);
                if (!this.destroyed) {
                  this.setBitmapLru(item.pageNumber, url);
                }
              } catch {
                // Ignore failed render
              }
            })
          );
        }

        this.scheduler = new PagePreloadScheduler(core.pdf, {
          hasExtracted: (p) => this.extractedCache.has(p),
          getExtracted: (p) => this.extractedCache.get(p),
          onExtracted: (p, data) => {
            this.extractedCache.set(p, data);
            this.emitIfRelevant(p);
          },
          hasBitmap: (p) => {
            const url = this.bitmapCache.get(p);
            // Upgrade low-res coverData thumbnail on Page 1 with crisp full-res render
            if (p === 1 && url && !url.startsWith("blob:")) {
              return false;
            }
            return Boolean(url);
          },
          onBitmap: (p, url) => {
            this.setBitmapLru(p, url);
            this.emitIfRelevant(p);
          },
          getDefaultAspectRatio: () => this.pageAspectRatio,
        });

        this.isReady = true;
        this.emitIfRelevant(undefined, true);

        // Start sliding window preload immediately while resolving TOC in parallel
        this.scheduler.updateSlidingWindow(startPage, []);

        void extractPdfToc(core.pdf).then((resolvedToc) => {
          if (this.destroyed) return;
          this.toc = resolvedToc;
          this.emitIfRelevant(undefined, true);
          this.scheduler?.updateSlidingWindow(
            startPage,
            resolvedToc.map((t) => t.page)
          );
        });
      } else {
        const loadedEpub = await loadEpubBookFromStoredPath(
          book.storedPath,
          book.coverData
        );
        if (this.destroyed) return;

        for (const page of loadedEpub.pages) {
          this.extractedCache.set(page.pageNumber, page);
        }
        if (loadedEpub.coverDataUrl) {
          this.bitmapCache.set(1, loadedEpub.coverDataUrl);
        }

        this.totalPages = loadedEpub.totalPages;
        this.pageAspectRatio = loadedEpub.pageAspectRatio;
        this.toc = loadedEpub.toc;
        this.isReady = true;
        this.emitIfRelevant(undefined, true);
      }
    } catch (err) {
      if (this.destroyed) return;
      this.errorMessage =
        err instanceof Error ? err.message : "Failed to load book file";
      this.isReady = true;
      this.emitIfRelevant(undefined, true);
    }
  }

  public syncReaderViewport(centerPage: number): void {
    if (!this.scheduler) return;
    this.scheduler.updateSlidingWindow(
      centerPage,
      this.toc.map((item) => item.page)
    );
  }

  public boostTargetPage(targetPage: number): void {
    if (!this.scheduler || this.totalPages <= 0) return;
    const spread = buildSpreadForPage(targetPage, this.totalPages);
    const pages = [
      spread.leftPage,
      ...(spread.rightPage ? [spread.rightPage] : []),
      spread.leftPage + 2,
      spread.leftPage + 3,
    ];
    this.scheduler.enqueuePages(pages, 0);
  }

  public destroy(): void {
    this.destroyed = true;
    this.scheduler?.destroy();
    this.scheduler = null;
    this.listeners.clear();

    for (const url of this.bitmapCache.values()) {
      if (url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
      }
    }
    this.bitmapCache.clear();
    this.extractedCache.clear();

    const task = this.loadingTask;
    this.loadingTask = null;
    if (task) {
      void task.destroy();
    }
  }
}

const sessionStore = new Map<string, BookReaderSession>();

export function getOrCreateBookSession(
  book: BookRecord,
  targetPageOverride?: number
): BookReaderSession {
  const existing = sessionStore.get(book.id);
  if (
    existing &&
    existing.storedPath === book.storedPath &&
    existing.schemaVersion === SESSION_SCHEMA_VERSION
  ) {
    // Refresh LRU order
    sessionStore.delete(book.id);
    sessionStore.set(book.id, existing);
    void existing.initialize(book, targetPageOverride);
    return existing;
  }

  if (existing) {
    existing.destroy();
    sessionStore.delete(book.id);
  }

  const created = new BookReaderSession(book);
  sessionStore.set(book.id, created);

  while (sessionStore.size > MAX_CACHED_BOOK_SESSIONS) {
    const oldestKey = sessionStore.keys().next().value;
    if (!oldestKey) break;
    const evicted = sessionStore.get(oldestKey);
    sessionStore.delete(oldestKey);
    evicted?.destroy();
  }

  void created.initialize(book, targetPageOverride);
  return created;
}

export function prewarmBookSession(
  book: BookRecord,
  targetPageOverride?: number
): void {
  warmPdfJsEngine();
  getOrCreateBookSession(book, targetPageOverride);
}

export function evictBookSession(bookId: string): void {
  const existing = sessionStore.get(bookId);
  if (existing) {
    existing.destroy();
    sessionStore.delete(bookId);
  }
}
