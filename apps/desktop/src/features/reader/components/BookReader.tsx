import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  updateBookReadingProgressInDb,
  type BookRecord,
} from "../../library/services/libraryDb";
import { useReaderFullscreen } from "../focus/useReaderFullscreen";
import {
  loadSavedReaderFontId,
  saveReaderFontId,
} from "../fonts/readerFontCatalog";
import { HighlightTooltip } from "../highlights/HighlightTooltip";
import { useBookHighlight } from "../highlights/useBookHighlight";
import { useBookDocument } from "../hooks/useBookDocument";
import { useSpreadNavigation } from "../hooks/useSpreadNavigation";
import { NoteEditorModal } from "../notes/NoteEditorModal";
import { NoteHoverTooltip } from "../notes/NoteHoverTooltip";
import { useBookNotes } from "../notes/useBookNotes";
import type { PaperTheme, ReaderFontId } from "../types/reader.types";
import { BookSpreadStage } from "./BookSpreadStage";
import { ContentsSidebar } from "./ContentsSidebar";
import { ReaderHeader } from "./ReaderHeader";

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
  const [paperTheme, setPaperTheme] = useState<PaperTheme>("vintage");
  const [fontId, setFontId] = useState<ReaderFontId>(() =>
    loadSavedReaderFontId()
  );
  const [focusNoteId, setFocusNoteId] = useState<string | null>(
    initialJumpNoteId ?? null
  );

  const hasUserTurnedPageRef = useRef(false);
  const initialSavedPageRef = useRef<number>(book.currentPage || 1);
  const lastPersistedPageRef = useRef<number>(book.currentPage || 1);
  const hasPersistedChangeRef = useRef(false);

  const handleFontChange = useCallback((nextFontId: ReaderFontId) => {
    setFontId(nextFontId);
    saveReaderFontId(nextFontId);
  }, []);

  const { isFocusMode, exitFocusMode, toggleFocusMode } = useReaderFullscreen();
  const doc = useBookDocument(book);
  const {
    isLoading: isDocLoading,
    totalPages,
    toc,
    syncViewportPreload,
    boostPagePreload,
  } = doc;

  const startPage = initialJumpPage ?? (book.currentPage || 1);
  const nav = useSpreadNavigation(totalPages, startPage, toc);

  const handlePrevSpread = useCallback(() => {
    hasUserTurnedPageRef.current = true;
    nav.goToPrevSpread();
  }, [nav]);

  const handleNextSpread = useCallback(() => {
    hasUserTurnedPageRef.current = true;
    nav.goToNextSpread();
  }, [nav]);

  const handleGoToPage = useCallback(
    (targetPage: number) => {
      hasUserTurnedPageRef.current = true;
      nav.goToPage(targetPage);
    },
    [nav]
  );

  const activeSpread = nav.flipState ? nav.flipState.toSpread : nav.currentSpread;

  const computeEffectiveProgressPage = useCallback(
    (candidatePage: number): number | null => {
      // When opened via Note jump, never overwrite saved reading progress with an earlier page
      if (initialJumpPage !== undefined) {
        const savedPage = initialSavedPageRef.current;
        if (!hasUserTurnedPageRef.current) {
          return null;
        }
        if (savedPage > 1 && candidatePage < savedPage) {
          return savedPage;
        }
        return candidatePage;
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
      if (totalPages <= 0) return;
      const currentVisiblePage =
        activeSpread.rightPage ?? activeSpread.leftPage;
      const reachedPage =
        initialJumpPage !== undefined
          ? Math.max(
              initialSavedPageRef.current,
              highlightedPage,
              currentVisiblePage
            )
          : Math.max(highlightedPage, currentVisiblePage);

      if (reachedPage > 1) {
        lastPersistedPageRef.current = reachedPage;
        hasPersistedChangeRef.current = true;
        void updateBookReadingProgressInDb(
          book.id,
          reachedPage,
          totalPages
        )
          .then(() => onProgressUpdated?.())
          .catch(() => {
            // Ignore transient DB lock
          });
      }
    },
    [
      activeSpread.leftPage,
      activeSpread.rightPage,
      book.id,
      initialJumpPage,
      onProgressUpdated,
      totalPages,
    ]
  );

  const spreadKey = `${nav.currentSpread.leftPage}-${nav.currentSpread.rightPage ?? "single"}`;
  const {
    highlight,
    pendingSelection,
    setDirectSelection,
    applyHighlightColor,
    dismissSelection,
    hideSelectionTooltip,
  } = useBookHighlight({
    bookId: book.id,
    spreadKey,
    fontId,
    isFocusMode,
    getExtractedPage: doc.getExtractedPage,
    onHighlightSaved: handleHighlightSaved,
  });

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
    spreadKey,
    fontId,
    isFocusMode,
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

  // Synchronize sliding preload window around the active spread
  useEffect(() => {
    if (isDocLoading || totalPages <= 0) return;
    syncViewportPreload(activeSpread.leftPage);
  }, [
    activeSpread.leftPage,
    activeSpread.rightPage,
    isDocLoading,
    syncViewportPreload,
    toc.length,
    totalPages,
  ]);

  const handleHoverTocPage = useCallback(
    (targetPage: number) => {
      boostPagePreload(targetPage);
    },
    [boostPagePreload]
  );

  // Persist current reading spread (both forward and backward, except earlier note-jumps)
  useEffect(() => {
    if (isDocLoading || totalPages <= 0) return;

    const reachedPage = activeSpread.rightPage ?? activeSpread.leftPage;
    const pageToSave = computeEffectiveProgressPage(reachedPage);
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
    activeSpread.leftPage,
    activeSpread.rightPage,
    book.id,
    computeEffectiveProgressPage,
    isDocLoading,
    onProgressUpdated,
    totalPages,
  ]);

  const handleBack = useCallback(async () => {
    if (isFocusMode) {
      await exitFocusMode();
    }
    if (totalPages > 0) {
      const reachedPage = activeSpread.rightPage ?? activeSpread.leftPage;
      const pageToSave = computeEffectiveProgressPage(reachedPage);
      if (
        pageToSave !== null &&
        pageToSave !== lastPersistedPageRef.current
      ) {
        lastPersistedPageRef.current = pageToSave;
        hasPersistedChangeRef.current = true;
        try {
          await updateBookReadingProgressInDb(
            book.id,
            pageToSave,
            totalPages
          );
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
    activeSpread.leftPage,
    activeSpread.rightPage,
    book.id,
    computeEffectiveProgressPage,
    exitFocusMode,
    isFocusMode,
    onBack,
    onProgressUpdated,
    totalPages,
  ]);

  // Keyboard controls for page turning and fullscreen hotkeys (F / Esc)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (noteModalSelection || isDocLoading || Boolean(doc.errorMessage)) {
        return;
      }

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
        if (pendingSelection) {
          event.preventDefault();
          dismissSelection();
          return;
        }
        if (isFocusMode) {
          event.preventDefault();
          void exitFocusMode();
        }
        return;
      }

      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.repeat &&
        event.key.toLowerCase() === "f"
      ) {
        event.preventDefault();
        if (pendingSelection) {
          dismissSelection();
        }
        void toggleFocusMode();
        return;
      }

      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        handleNextSpread();
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        handlePrevSpread();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    dismissSelection,
    doc.errorMessage,
    exitFocusMode,
    handleNextSpread,
    handlePrevSpread,
    isDocLoading,
    isFocusMode,
    noteModalSelection,
    pendingSelection,
    toggleFocusMode,
  ]);

  if (isFocusMode && !doc.isLoading && !doc.errorMessage) {
    return (
      <div
        data-no-maximize
        className="fixed inset-0 z-50 h-screen w-screen overflow-hidden"
      >
        <BookSpreadStage
          currentSpread={nav.currentSpread}
          flipState={nav.flipState}
          pageAspectRatio={doc.pageAspectRatio}
          paperTheme={paperTheme}
          fontId={fontId}
          isFocusMode
          canGoPrev={nav.canGoPrev}
          canGoNext={nav.canGoNext}
          spreadLabel={nav.spreadLabel}
          highlight={highlight}
          notes={notes}
          focusNoteId={focusNoteId}
          hasActiveSelection={pendingSelection !== null}
          getExtractedPage={doc.getExtractedPage}
          getPageBitmap={doc.getPageBitmap}
          onSelectRange={setDirectSelection}
          onPageScroll={handlePageScroll}
          onPrev={handlePrevSpread}
          onNext={handleNextSpread}
        />

        {pendingSelection && (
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
      </div>
    );
  }

  return (
    <div className="animate-fade-in flex h-screen w-full flex-col overflow-hidden bg-[#f5e5cc]">
      <ReaderHeader
        title={book.title}
        paperTheme={paperTheme}
        fontId={fontId}
        isFocusMode={isFocusMode}
        onBack={() => void handleBack()}
        onPaperThemeChange={setPaperTheme}
        onFontIdChange={handleFontChange}
        onToggleFocus={() => void toggleFocusMode()}
      />

      {doc.isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2
            className="h-6 w-6 animate-spin text-[#000000]/55"
            strokeWidth={2}
          />
        </div>
      ) : doc.errorMessage ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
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
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <BookSpreadStage
            currentSpread={nav.currentSpread}
            flipState={nav.flipState}
            pageAspectRatio={doc.pageAspectRatio}
            paperTheme={paperTheme}
            fontId={fontId}
            isFocusMode={false}
            canGoPrev={nav.canGoPrev}
            canGoNext={nav.canGoNext}
            spreadLabel={nav.spreadLabel}
            highlight={highlight}
            notes={notes}
            focusNoteId={focusNoteId}
            hasActiveSelection={pendingSelection !== null}
            getExtractedPage={doc.getExtractedPage}
            getPageBitmap={doc.getPageBitmap}
            onSelectRange={setDirectSelection}
            onPageScroll={handlePageScroll}
            onPrev={handlePrevSpread}
            onNext={handleNextSpread}
          />

          <ContentsSidebar
            toc={doc.toc}
            activeTocId={nav.activeTocId}
            onSelectPage={handleGoToPage}
            onHoverPage={handleHoverTocPage}
          />
        </div>
      )}

      {pendingSelection && (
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
    </div>
  );
}
