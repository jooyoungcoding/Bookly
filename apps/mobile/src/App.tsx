import { useCallback, useEffect, useMemo, useState } from "react";
import { WelcomeScreen } from "./features/shared/components/WelcomeScreen";
import { HomeScreen } from "./features/library/screens/HomeScreen";
import { NotesScreen } from "./features/library/screens/NotesScreen";
import { useLibrary } from "./features/library/hooks/useLibrary";
import type { BookRecord } from "./features/library/services/libraryDb";
import { BookDetail } from "./features/book-detail/components/BookDetail";
import { BookReader } from "./features/reader/components/BookReader";
import {
  evictBookSession,
  prewarmBookSession,
} from "./features/reader/pdf/bookSessionCache";
import { evictCachedBookHighlight } from "./features/reader/highlights/useBookHighlight";
import { evictCachedBookNotes } from "./features/reader/notes/useBookNotes";
import { warmPdfJsEngine } from "./features/reader/pdf/pdfLoader";
import "./App.css";

type Screen = "welcome" | "home" | "notes";

interface ReadingTarget {
  bookId: string;
  jumpPage?: number;
  jumpNoteId?: string;
}

function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [readingTarget, setReadingTarget] = useState<ReadingTarget | null>(
    null
  );
  const library = useLibrary();

  const selectedBook = useMemo(
    () => library.books.find((item) => item.id === selectedBookId) ?? null,
    [library.books, selectedBookId]
  );

  const readingBook = useMemo(
    () =>
      readingTarget
        ? (library.books.find((item) => item.id === readingTarget.bookId) ??
          null)
        : null,
    [library.books, readingTarget]
  );

  useEffect(() => {
    if (screen === "home" || screen === "notes") {
      warmPdfJsEngine();
    }
  }, [screen]);

  useEffect(() => {
    if (selectedBook) {
      prewarmBookSession(selectedBook);
    }
  }, [selectedBook]);

  const handleWelcomeComplete = useCallback(() => {
    setScreen("home");
  }, []);

  const handleSelectBook = useCallback((book: BookRecord) => {
    prewarmBookSession(book);
    window.history.pushState({ view: "detail", bookId: book.id }, "");
    setSelectedBookId(book.id);
  }, []);

  const handleBackToHome = useCallback(() => {
    setReadingTarget(null);
    setSelectedBookId(null);
    setScreen("home");
  }, []);

  const handleOpenNotes = useCallback(() => {
    window.history.pushState({ view: "notes" }, "");
    setReadingTarget(null);
    setSelectedBookId(null);
    setScreen("notes");
  }, []);

  const handleReadBook = useCallback((book: BookRecord) => {
    window.history.pushState({ view: "reader", bookId: book.id }, "");
    setReadingTarget({ bookId: book.id });
  }, []);

  const handleOpenBookNote = useCallback(
    (bookId: string, pageNumber: number, noteId: string) => {
      const targetBook = library.books.find((b) => b.id === bookId);
      if (targetBook) {
        prewarmBookSession(targetBook, pageNumber);
      }
      window.history.pushState(
        {
          view: "reader",
          bookId,
          jumpPage: pageNumber,
          jumpNoteId: noteId,
        },
        ""
      );
      setReadingTarget({ bookId, jumpPage: pageNumber, jumpNoteId: noteId });
    },
    [library.books]
  );

  const handleCloseReader = useCallback(() => {
    setReadingTarget(null);
  }, []);

  const handleDeleteBook = useCallback(
    async (book: BookRecord) => {
      evictBookSession(book.id);
      evictCachedBookHighlight(book.id);
      evictCachedBookNotes(book.id);
      await library.deleteBook(book);
      setReadingTarget(null);
      setSelectedBookId(null);
    },
    [library]
  );

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as {
        view?: string;
        bookId?: string;
        jumpPage?: number;
        jumpNoteId?: string;
      } | null;
      if (state?.view === "reader" && state.bookId) {
        setReadingTarget({
          bookId: state.bookId,
          jumpPage: state.jumpPage,
          jumpNoteId: state.jumpNoteId,
        });
      } else if (state?.view === "notes") {
        setReadingTarget(null);
        setSelectedBookId(null);
        setScreen("notes");
      } else if (state?.view === "detail" && state.bookId) {
        setReadingTarget(null);
        setSelectedBookId(state.bookId);
        setScreen("home");
      } else {
        setReadingTarget(null);
        setSelectedBookId(null);
        setScreen("home");
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  if (screen === "welcome") {
    return <WelcomeScreen onComplete={handleWelcomeComplete} />;
  }

  if (readingBook && readingTarget) {
    return (
      <BookReader
        key={`${readingBook.id}-${readingTarget.jumpPage ?? "resume"}-${readingTarget.jumpNoteId ?? "none"}`}
        book={readingBook}
        initialJumpPage={readingTarget.jumpPage}
        initialJumpNoteId={readingTarget.jumpNoteId}
        onBack={handleCloseReader}
        onProgressUpdated={library.refreshBooks}
      />
    );
  }

  if (screen === "notes") {
    return (
      <NotesScreen
        onBack={handleBackToHome}
        onSelectNote={handleOpenBookNote}
      />
    );
  }

  if (selectedBook) {
    return (
      <BookDetail
        book={selectedBook}
        onBack={handleBackToHome}
        onRead={handleReadBook}
        onDelete={handleDeleteBook}
        onMetadataUpdated={library.refreshBooks}
      />
    );
  }

  return (
    <HomeScreen
      library={library}
      onSelectBook={handleSelectBook}
      onOpenNotes={handleOpenNotes}
    />
  );
}

export default App;
