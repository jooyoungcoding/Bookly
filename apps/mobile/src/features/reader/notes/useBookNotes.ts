import { useCallback, useEffect, useRef, useState } from "react";
import type { ResolvedPageSelection } from "../highlights/highlightGeometry";
import type { BookNote, ReaderFontId } from "../types/reader.types";
import {
  generateNoteId,
  insertBookNoteToDb,
  listBookNotesFromDb,
} from "./noteDb";

const memoryBookNotesCache = new Map<string, BookNote[]>();

export function evictCachedBookNotes(bookId: string): void {
  memoryBookNotesCache.delete(bookId);
}

export interface HoveredNotePreview {
  noteId: string;
  noteText: string;
  anchorRect: {
    left: number;
    top: number;
    width: number;
    bottom: number;
  };
}

export interface UseBookNotesOptions {
  bookId: string;
  pageNumber: number;
  fontId: ReaderFontId;
  fontSize: number;
}

export interface BookNotesState {
  notes: BookNote[];
  noteModalSelection: ResolvedPageSelection | null;
  hoveredNote: HoveredNotePreview | null;
  openNoteModalForSelection: (selection: ResolvedPageSelection) => void;
  closeNoteModal: () => void;
  saveNoteForSelection: (noteText: string) => void;
  clearHoveredNote: () => void;
}

export function useBookNotes({
  bookId,
  pageNumber,
  fontId,
  fontSize,
}: UseBookNotesOptions): BookNotesState {
  const [notes, setNotes] = useState<BookNote[]>(
    () => memoryBookNotesCache.get(bookId) ?? []
  );
  const [noteModalSelection, setNoteModalSelection] =
    useState<ResolvedPageSelection | null>(null);
  const [hoveredNote, setHoveredNote] = useState<HoveredNotePreview | null>(
    null
  );

  const notesRef = useRef<BookNote[]>(notes);
  notesRef.current = notes;

  useEffect(() => {
    let active = true;
    if (memoryBookNotesCache.has(bookId)) {
      setNotes(memoryBookNotesCache.get(bookId) ?? []);
    }

    void listBookNotesFromDb(bookId)
      .then((loaded) => {
        if (!active) return;
        memoryBookNotesCache.set(bookId, loaded);
        setNotes(loaded);
      })
      .catch(() => {
        // Ignore transient SQLite error
      });

    return () => {
      active = false;
    };
  }, [bookId]);

  // Clear active note tooltip when turning pages or changing typography
  useEffect(() => {
    setHoveredNote(null);
  }, [pageNumber, fontId, fontSize]);

  useEffect(() => {
    const resolveNotePreviewFromEl = (
      noteEl: HTMLElement
    ): HoveredNotePreview | null => {
      const noteId = noteEl.dataset.noteId;
      if (!noteId) return null;
      const matched = notesRef.current.find((item) => item.id === noteId);
      if (!matched) return null;
      const rect = noteEl.getBoundingClientRect();
      return {
        noteId,
        noteText: matched.noteText,
        anchorRect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          bottom: rect.bottom,
        },
      };
    };

    // Tap on a highlighted note to show/toggle its note text on touch devices
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-note-tooltip]")) {
        return;
      }

      const domSelectedText = window.getSelection()?.toString().trim() ?? "";
      if (domSelectedText.length > 0) {
        return;
      }

      const noteEl = target?.closest<HTMLElement>("[data-note-id]");
      if (!noteEl) {
        setHoveredNote((prev) => (prev ? null : prev));
        return;
      }

      const preview = resolveNotePreviewFromEl(noteEl);
      if (!preview) {
        setHoveredNote((prev) => (prev ? null : prev));
        return;
      }

      setHoveredNote((prev) =>
        prev && prev.noteId === preview.noteId ? null : preview
      );
    };

    // Keep mouse hover preview working on desktop/emulator previews
    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const target = event.target as HTMLElement | null;
      const noteEl = target?.closest<HTMLElement>("[data-note-id]");
      if (!noteEl) {
        setHoveredNote((prev) => (prev ? null : prev));
        return;
      }

      const preview = resolveNotePreviewFromEl(noteEl);
      if (!preview) {
        setHoveredNote((prev) => (prev ? null : prev));
        return;
      }

      setHoveredNote((prev) => {
        if (
          prev &&
          prev.noteId === preview.noteId &&
          Math.abs(prev.anchorRect.top - preview.anchorRect.top) < 2 &&
          Math.abs(prev.anchorRect.left - preview.anchorRect.left) < 2
        ) {
          return prev;
        }
        return preview;
      });
    };

    document.addEventListener("click", handleClick);
    document.addEventListener("pointermove", handlePointerMove);
    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  const openNoteModalForSelection = useCallback(
    (selection: ResolvedPageSelection) => {
      setHoveredNote(null);
      setNoteModalSelection(selection);
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) {
        sel.removeAllRanges();
      }
    },
    []
  );

  const closeNoteModal = useCallback(() => {
    setNoteModalSelection(null);
  }, []);

  const saveNoteForSelection = useCallback(
    (noteText: string) => {
      if (!noteModalSelection) return;
      const targetSel = noteModalSelection;
      setNoteModalSelection(null);

      const newNote: BookNote = {
        id: generateNoteId(),
        bookId,
        pageNumber: targetSel.pageNumber,
        startBlockIndex: targetSel.startBlockIndex,
        startCharOffset: targetSel.startCharOffset,
        endBlockIndex: targetSel.endBlockIndex,
        endCharOffset: targetSel.endCharOffset,
        selectedText: targetSel.selectedText,
        noteText,
        pdfRects: targetSel.pdfRects,
        createdAt: Date.now(),
      };

      setNotes((prev) => {
        const next = [...prev, newNote];
        memoryBookNotesCache.set(bookId, next);
        return next;
      });

      void insertBookNoteToDb(newNote).catch((err) => {
        console.error("Failed to save book note to SQLite:", err);
      });
    },
    [bookId, noteModalSelection]
  );

  const clearHoveredNote = useCallback(() => {
    setHoveredNote((prev) => (prev ? null : prev));
  }, []);

  return {
    notes,
    noteModalSelection,
    hoveredNote,
    openNoteModalForSelection,
    closeNoteModal,
    saveNoteForSelection,
    clearHoveredNote,
  };
}
