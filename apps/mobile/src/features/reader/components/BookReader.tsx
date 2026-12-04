import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  updateBookReadingProgressInDb,
  type BookRecord,
} from "../../library/services/libraryDb";
import {
  loadSavedPaperTheme,
  PAPER_THEME_COLORS,
  savePaperTheme,
} from "../appearance/paperThemes";
import {
  loadSavedReaderFontId,
  loadSavedReaderFontSize,
  saveReaderFontId,
  saveReaderFontSize,
} from "../fonts/readerFontCatalog";
import { HighlightTooltip } from "../highlights/HighlightTooltip";
import { useBookHighlight } from "../highlights/useBookHighlight";
import { useBookDocument } from "../hooks/useBookDocument";
import { NoteEditorModal } from "../notes/NoteEditorModal";
import { NoteHoverTooltip } from "../notes/NoteHoverTooltip";
import { useBookNotes } from "../notes/useBookNotes";
import type { PaperTheme, ReaderFontId, TocItem } from "../types/reader.types";
import { ContentsSidebar } from "./ContentsSidebar";
import { ReaderFooter } from "./ReaderFooter";
import { ReaderHeader } from "./ReaderHeader";
import {
  SinglePageStage,
  type SinglePageStageHandle,
} from "./SinglePageStage";

export interface BookReaderProps {
  book: BookRecord;
  initialJumpPage?: number;
  initialJumpNoteId?: string;
  onBack: () => void;
  onProgressUpdated?: () => Promise<void> | void;
}

export function BookReader({
  book,
  initialJumpPage,
  initialJumpNoteId,
  onBack,
  onProgressUpdated,
}: BookReaderProps) {
  const [paperTheme, setPaperTheme] = useState<PaperTheme>(() =>
    loadSavedPaperTheme()
  );
  const [fontId, setFontId] = useState<ReaderFontId>(() =>
    loadSavedReaderFontId()
  );
  const [fontSize, setFontSize] = useState<number>(() =>
    loadSavedReaderFontSize()
  );
  const [focusNoteId, setFocusNoteId] = useState<string | null>(
    initialJumpNoteId ?? null
  );
  const [isTocOpen, setIsTocOpen] = useState(false);

  const doc = useBookDocument(book);
  const {
    isLoading: isDocLoading,
    totalPages,
    toc,
    syncViewportPreload,
    boostPagePreload,
  } = doc;

  const [currentPage, setCurrentPage] = useState<number>(() =>
    Math.max(1, initialJumpPage ?? (book.currentPage || 1))
  );

  const stageRef = useRef<SinglePageStageHandle>(null);
  const hasUserTurnedPageRef = useRef(false);
  const initialSavedPageRef = useRef<number>(book.currentPage || 1);
  const lastPersistedPageRef = useRef<number>(book.currentPage || 1);
  const hasPersistedChangeRef = useRef(false);
  const highlightPageRef = useRef<number | null>(null);

  // Clamp initial page once totalPages is known
  useEffect(() => {
    if (isDocLoading || totalPages <= 0) return;
    setCurrentPage((prev) => Math.max(1, Math.min(totalPages, prev)));
  }, [isDocLoading, totalPages]);

  const handlePaperThemeChange = useCallback((nextTheme: PaperTheme) => {
    setPaperTheme(nextTheme);
    savePaperTheme(nextTheme);
  }, []);

  const handleFontIdChange = useCallback((nextFontId: ReaderFontId) => {
    setFontId(nextFontId);
    saveReaderFontId(nextFontId);
  }, []);

  const handleFontSizeChange = useCallback((nextSizePx: number) => {
    setFontSize(nextSizePx);
    saveReaderFontSize(nextSizePx);
  }, []);

  const canGoPrev = currentPage > 1;
  const canGoNext = totalPages > 0 && currentPage < totalPages;

  const handlePrevPage = useCallback(() => {
    hasUserTurnedPageRef.current = true;
    setFocusNoteId(null);
    setCurrentPage((prev) => Math.max(1, prev - 1));
  }, []);

  const handleNextPage = useCallback(() => {
    if (totalPages <= 0) return;
    hasUserTurnedPageRef.current = true;
    setFocusNoteId(null);
    setCurrentPage((prev) => Math.min(totalPages, prev + 1));
  }, [totalPages]);

  const handleSlidePrev = useCallback(() => {
    if (!canGoPrev) return;
    if (stageRef.current) {
      stageRef.current.slidePrev();
    } else {
      handlePrevPage();
    }
  }, [canGoPrev, handlePrevPage]);

  const handleSlideNext = useCallback(() => {
    if (!canGoNext) return;
    if (stageRef.current) {
      stageRef.current.slideNext();
    } else {
      handleNextPage();
    }
  }, [canGoNext, handleNextPage]);

  const computeEffectiveProgressPage = useCallback(
    (candidatePage: number): number | null => {
      const activeHighlightPage = highlightPageRef.current;

      if (initialJumpPage !== undefined) {
        const savedPage = initialSavedPageRef.current;
        if (!hasUserTurnedPageRef.current) {
          return null;
        }
        const floorPage = Math.max(
          savedPage > 1 ? savedPage : 1,
          activeHighlightPage ?? 1
        );
        if (floorPage > 1 && candidatePage < floorPage) {
          return floorPage;
        }
        return candidatePage > 1 ? candidatePage : null;
      }

      if (activeHighlightPage !== null && candidatePage < activeHighlightPage) {
        return activeHighlightPage > 1 ? activeHighlightPage : null;
      }

      if (candidatePage <= 1) {
        return null;
      }
      return candidatePage;
    },
    [initialJumpPage]
  );

  const handleHighlightSaved = useCallback(
    (highlightedPage: number) => {
      setFocusNoteId(null);
      highlightPageRef.current = highlightedPage;
      if (totalPages <= 0) return;
      const reachedPage =
        initialJumpPage !== undefined
          ? Math.max(initialSavedPageRef.current, highlightedPage, currentPage)
          : Math.max(highlightedPage, currentPage);

      if (reachedPage > 1) {
        lastPersistedPageRef.current = reachedPage;
        hasPersistedChangeRef.current = true;
        void updateBookReadingProgressInDb(book.id, reachedPage, totalPages)
          .then(() => onProgressUpdated?.())
          .catch(() => {
            // Ignore transient SQLite lock
          });
      }
    },
    [book.id, currentPage, initialJumpPage, onProgressUpdated, totalPages]
  );

  const {
    highlight,
    pendingSelection,
    applyHighlightColor,
    dismissSelection,
    hideSelectionTooltip,
  } = useBookHighlight({
    bookId: book.id,
    pageNumber: currentPage,
    fontId,
    fontSize,
    getExtractedPage: doc.getExtractedPage,
    onHighlightSaved: handleHighlightSaved,
  });

  highlightPageRef.current = highlight?.pageNumber ?? null;

  // On normal Continue (not a Note jump), never open behind the active reading highlight
  useEffect(() => {
    if (
      initialJumpPage !== undefined ||
      hasUserTurnedPageRef.current ||
      !highlight
    ) {
      return;
    }
    const targetHighlightPage =
      totalPages > 0
        ? Math.max(1, Math.min(totalPages, highlight.pageNumber))
        : highlight.pageNumber;
    if (targetHighlightPage > currentPage) {
      setCurrentPage(targetHighlightPage);
    }
  }, [currentPage, highlight, initialJumpPage, totalPages]);

  const {
    notes,
    noteModalSelection,
    hoveredNote,
    openNoteModalForSelection,
    closeNoteModal,
    saveNoteForSelection,
    clearHoveredNote,
  } = useBookNotes({
    bookId: book.id,
    pageNumber: currentPage,
    fontId,
    fontSize,
  });

  const handleSaveNote = useCallback(
    (noteText: string) => {
      setFocusNoteId(null);
      saveNoteForSelection(noteText);
    },
    [saveNoteForSelection]
  );

  const handlePageScroll = useCallback(() => {
    hideSelectionTooltip();
    clearHoveredNote();
  }, [clearHoveredNote, hideSelectionTooltip]);

  const handleOpenNoteModal = useCallback(() => {
    if (!pendingSelection) return;
    const captured = pendingSelection;
    dismissSelection();
    openNoteModalForSelection(captured);
  }, [dismissSelection, openNoteModalForSelection, pendingSelection]);

  const activeTocId = useMemo(() => {
    if (toc.length === 0) return null;
    let bestItem: TocItem | null = null;
    for (const item of toc) {
      if (item.page <= currentPage) {
        if (!bestItem || item.page >= bestItem.page) {
          bestItem = item;
        }
      }
    }
    return bestItem?.id ?? null;
  }, [currentPage, toc]);

  const handleToggleToc = useCallback(() => {
    hideSelectionTooltip();
    clearHoveredNote();
    setIsTocOpen((prev) => !prev);
  }, [clearHoveredNote, hideSelectionTooltip]);

  const handleCloseToc = useCallback(() => {
    setIsTocOpen(false);
  }, []);

  const handleSelectTocPage = useCallback(
    (targetPage: number) => {
      if (totalPages <= 0) return;
      const clamped = Math.max(1, Math.min(totalPages, Math.floor(targetPage)));
      hasUserTurnedPageRef.current = true;
      setFocusNoteId(null);
      dismissSelection();
      clearHoveredNote();
      setCurrentPage(clamped);
      setIsTocOpen(false);
    },
    [clearHoveredNote, dismissSelection, totalPages]
  );

  const handleHoverTocPage = useCallback(
    (targetPage: number) => {
      boostPagePreload(targetPage);
    },
    [boostPagePreload]
  );

  // Preload sliding window around currentPage
  useEffect(() => {
    if (isDocLoading || totalPages <= 0) return;
    syncViewportPreload(currentPage);
  }, [currentPage, isDocLoading, syncViewportPreload, totalPages]);

  // Persist reading progress to SQLite when turning pages
  useEffect(() => {
    if (isDocLoading || totalPages <= 0) return;
    const pageToSave = computeEffectiveProgressPage(currentPage);
    if (pageToSave === null || pageToSave === lastPersistedPageRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastPersistedPageRef.current = pageToSave;
      hasPersistedChangeRef.current = true;
      void updateBookReadingProgressInDb(book.id, pageToSave, totalPages)
        .then(() => onProgressUpdated?.())
        .catch(() => {
          // Ignore transient SQLite lock
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    book.id,
    computeEffectiveProgressPage,
    currentPage,
    isDocLoading,
    onProgressUpdated,
    totalPages,
  ]);

  const handleBack = useCallback(async () => {
    if (totalPages > 0) {
      const pageToSave = computeEffectiveProgressPage(currentPage);
      if (
        pageToSave !== null &&
        pageToSave !== lastPersistedPageRef.current
      ) {
        lastPersistedPageRef.current = pageToSave;
        hasPersistedChangeRef.current = true;
        try {
          await updateBookReadingProgressInDb(book.id, pageToSave, totalPages);
        } catch {
          // Ignore DB error on exit
        }
      }
      if (hasPersistedChangeRef.current) {
        await onProgressUpdated?.();
      }
    }
    onBack();
  }, [
    book.id,
    computeEffectiveProgressPage,
    currentPage,
    onBack,
    onProgressUpdated,
    totalPages,
  ]);

  // Keyboard navigation support (Left / Right / PageUp / PageDown / Escape)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (noteModalSelection) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === "Escape") {
        if (isTocOpen) {
          event.preventDefault();
          setIsTocOpen(false);
          return;
        }
        if (pendingSelection) {
          event.preventDefault();
          dismissSelection();
          return;
        }
        void handleBack();
        return;
      }
      if (isTocOpen || isDocLoading || Boolean(doc.errorMessage)) return;

      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        handleSlideNext();
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        handleSlidePrev();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    dismissSelection,
    doc.errorMessage,
    handleBack,
    handleSlideNext,
    handleSlidePrev,
    isDocLoading,
    isTocOpen,
    noteModalSelection,
    pendingSelection,
  ]);

  return (
    <div className="animate-fade-in flex h-dvh w-full flex-col overflow-hidden bg-[#f5e5cc]">
      <ReaderHeader
        title={book.title}
        paperTheme={paperTheme}
        fontId={fontId}
        fontSize={fontSize}
        isTocOpen={isTocOpen}
        onBack={() => void handleBack()}
        onPaperThemeChange={handlePaperThemeChange}
        onFontIdChange={handleFontIdChange}
        onFontSizeChange={handleFontSizeChange}
        onToggleToc={handleToggleToc}
      />

      {doc.isLoading ? (
        <div
          className="flex flex-1 items-center justify-center transition-colors duration-200"
          style={{ backgroundColor: PAPER_THEME_COLORS[paperTheme] }}
        >
          <Loader2
            className="h-6 w-6 animate-spin text-[#000000]/55"
            strokeWidth={2}
          />
        </div>
      ) : doc.errorMessage ? (
        <div
          className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center transition-colors duration-200"
          style={{ backgroundColor: PAPER_THEME_COLORS[paperTheme] }}
        >
          <p className="text-sm font-medium text-[#f56565]">
            {doc.errorMessage}
          </p>
          <button
            type="button"
            onClick={() => void handleBack()}
            className="cursor-pointer rounded-[9px] border-0 bg-[#000000]/8 px-4 py-2 text-xs font-semibold text-[#000000] shadow-none ring-0 outline-none transition-colors hover:bg-[#000000]/14 focus:outline-none"
          >
            Back to details
          </button>
        </div>
      ) : (
        <>
          <SinglePageStage
            ref={stageRef}
            pageNumber={currentPage}
            totalPages={totalPages}
            paperTheme={paperTheme}
            fontId={fontId}
            fontSize={fontSize}
            canGoPrev={canGoPrev}
            canGoNext={canGoNext}
            getExtractedPage={doc.getExtractedPage}
            getPageBitmap={doc.getPageBitmap}
            highlight={highlight}
            notes={notes}
            focusNoteId={focusNoteId}
            onPageScroll={handlePageScroll}
            onPrev={handlePrevPage}
            onNext={handleNextPage}
          />
          <ReaderFooter
            currentPage={currentPage}
            totalPages={totalPages}
            canGoPrev={canGoPrev}
            canGoNext={canGoNext}
            onPrev={handleSlidePrev}
            onNext={handleSlideNext}
          />
        </>
      )}

      {pendingSelection && !noteModalSelection && (
        <HighlightTooltip
          anchorRect={pendingSelection.anchorRect}
          onSelectColor={applyHighlightColor}
          onAddNote={handleOpenNoteModal}
        />
      )}

      {hoveredNote && !pendingSelection && !noteModalSelection && (
        <NoteHoverTooltip
          noteText={hoveredNote.noteText}
          anchorRect={hoveredNote.anchorRect}
        />
      )}

      <NoteEditorModal
        isOpen={noteModalSelection !== null}
        selectedText={noteModalSelection?.selectedText ?? ""}
        onClose={closeNoteModal}
        onSave={handleSaveNote}
      />

      <ContentsSidebar
        isOpen={isTocOpen}
        toc={toc}
        activeTocId={activeTocId}
        onSelectPage={handleSelectTocPage}
        onHoverPage={handleHoverTocPage}
        onClose={handleCloseToc}
      />
    </div>
  );
}
