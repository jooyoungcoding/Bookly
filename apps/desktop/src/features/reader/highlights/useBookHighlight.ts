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
  spreadKey: string;
  fontId: ReaderFontId;
  isFocusMode: boolean;
  getExtractedPage: (pageNumber: number) => ExtractedPageData | null;
  onHighlightSaved?: (pageNumber: number) => void;
}

export interface BookHighlightState {
  highlight: BookHighlight | null;
  pendingSelection: ResolvedPageSelection | null;
  setDirectSelection: (selection: ResolvedPageSelection | null) => void;
  applyHighlightColor: (color: HighlightColor) => void;
  dismissSelection: () => void;
  hideSelectionTooltip: () => void;
}

export function useBookHighlight({
  bookId,
  spreadKey,
  fontId,
  isFocusMode,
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

  // Clear floating tooltip when turning pages or switching modes
  useEffect(() => {
    setPendingSelection(null);
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      sel.removeAllRanges();
    }
  }, [spreadKey, fontId, isFocusMode]);

  useEffect(() => {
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

    const handleMouseUp = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("[data-highlight-tooltip]") ||
        target?.closest('[data-page-mode="pdf"]')
      ) {
        return;
      }
      // Wait 1 frame so double-click / drag selection range settles cleanly
      requestAnimationFrame(evaluateCurrentSelection);
    };

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest("[data-highlight-tooltip]") ||
        target?.closest('[data-page-mode="pdf"]')
      ) {
        return;
      }
      setPendingSelection(null);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.shiftKey || event.key.startsWith("Arrow")) {
        requestAnimationFrame(evaluateCurrentSelection);
      }
    };

    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keyup", handleKeyUp);

    return () => {
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keyup", handleKeyUp);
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

      // Optimistic instant update (replaces any older highlight for this book)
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
    setDirectSelection: setPendingSelection,
    applyHighlightColor,
    dismissSelection,
    hideSelectionTooltip,
  };
}
