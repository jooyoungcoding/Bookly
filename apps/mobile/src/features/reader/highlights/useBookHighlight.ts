import { useCallback, useEffect, useState } from "react";
import type {
  BookHighlight,
  ExtractedPageData,
  HighlightColor,
  ReaderFontId,
} from "../types/reader.types";
import {
  getBookHighlightFromDb,
  saveBookHighlightToDb,
} from "./highlightDb";
import {
  resolveDomSelectionToPageHighlight,
  type ResolvedPageSelection,
} from "./highlightGeometry";

const memoryHighlightCache = new Map<string, BookHighlight | null>();

export function evictCachedBookHighlight(bookId: string): void {
  memoryHighlightCache.delete(bookId);
}

export interface UseBookHighlightOptions {
  bookId: string;
  pageNumber: number;
  fontId: ReaderFontId;
  fontSize: number;
  getExtractedPage: (pageNumber: number) => ExtractedPageData | null;
  onHighlightSaved?: (pageNumber: number) => void;
}

export interface BookHighlightState {
  highlight: BookHighlight | null;
  pendingSelection: ResolvedPageSelection | null;
  applyHighlightColor: (color: HighlightColor) => void;
  dismissSelection: () => void;
  hideSelectionTooltip: () => void;
}

export function useBookHighlight({
  bookId,
  pageNumber,
  fontId,
  fontSize,
  getExtractedPage,
  onHighlightSaved,
}: UseBookHighlightOptions): BookHighlightState {
  const [highlight, setHighlight] = useState<BookHighlight | null>(() =>
    memoryHighlightCache.has(bookId)
      ? (memoryHighlightCache.get(bookId) ?? null)
      : null
  );
  const [pendingSelection, setPendingSelection] =
    useState<ResolvedPageSelection | null>(null);

  useEffect(() => {
    let active = true;
    if (memoryHighlightCache.has(bookId)) {
      setHighlight(memoryHighlightCache.get(bookId) ?? null);
    }

    void getBookHighlightFromDb(bookId)
      .then((loaded) => {
        if (!active) return;
        memoryHighlightCache.set(bookId, loaded);
        setHighlight(loaded);
      })
      .catch(() => {
        // Ignore transient SQLite error
      });

    return () => {
      active = false;
    };
  }, [bookId]);

  const dismissSelection = useCallback(() => {
    setPendingSelection(null);
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      sel.removeAllRanges();
    }
  }, []);

  // Clear floating tooltip when turning pages or changing typography
  useEffect(() => {
    setPendingSelection(null);
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      sel.removeAllRanges();
    }
  }, [pageNumber, fontId, fontSize]);

  useEffect(() => {
    let selectionDebounceTimer: number | null = null;

    const evaluateCurrentSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setPendingSelection(null);
        return;
      }

      const resolved = resolveDomSelectionToPageHighlight(sel, (pageNum) => {
        return getExtractedPage(pageNum)?.blocks ?? null;
      });

      setPendingSelection(resolved);
    };

    // Mobile long-press & selection handle dragging fire selectionchange
    const handleSelectionChange = () => {
      if (selectionDebounceTimer !== null) {
        window.clearTimeout(selectionDebounceTimer);
      }
      selectionDebounceTimer = window.setTimeout(() => {
        selectionDebounceTimer = null;
        evaluateCurrentSelection();
      }, 120);
    };

    const handlePointerUp = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-highlight-tooltip]")) {
        return;
      }
      requestAnimationFrame(evaluateCurrentSelection);
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-highlight-tooltip]")) {
        return;
      }
      setPendingSelection(null);
    };

    const handleTouchEnd = (event: TouchEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-highlight-tooltip]")) {
        return;
      }
      requestAnimationFrame(evaluateCurrentSelection);
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    document.addEventListener("pointerup", handlePointerUp);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("touchend", handleTouchEnd);

    return () => {
      if (selectionDebounceTimer !== null) {
        window.clearTimeout(selectionDebounceTimer);
      }
      document.removeEventListener("selectionchange", handleSelectionChange);
      document.removeEventListener("pointerup", handlePointerUp);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [getExtractedPage]);

  const applyHighlightColor = useCallback(
    (color: HighlightColor) => {
      if (!pendingSelection) return;

      const nextRecord: BookHighlight = {
        bookId,
        pageNumber: pendingSelection.pageNumber,
        startBlockIndex: pendingSelection.startBlockIndex,
        startCharOffset: pendingSelection.startCharOffset,
        endBlockIndex: pendingSelection.endBlockIndex,
        endCharOffset: pendingSelection.endCharOffset,
        selectedText: pendingSelection.selectedText,
        color,
        pdfRects: pendingSelection.pdfRects,
        updatedAt: Date.now(),
      };

      memoryHighlightCache.set(bookId, nextRecord);
      setHighlight(nextRecord);
      setPendingSelection(null);

      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) {
        sel.removeAllRanges();
      }

      void saveBookHighlightToDb(nextRecord)
        .then((saved) => {
          memoryHighlightCache.set(bookId, saved);
        })
        .catch(() => {
          // Keep optimistic in-memory highlight even if DB retries
        });

      onHighlightSaved?.(pendingSelection.pageNumber);
    },
    [bookId, onHighlightSaved, pendingSelection]
  );

  const hideSelectionTooltip = useCallback(() => {
    setPendingSelection((prev) => (prev ? null : prev));
  }, []);

  return {
    highlight,
    pendingSelection,
    applyHighlightColor,
    dismissSelection,
    hideSelectionTooltip,
  };
}
