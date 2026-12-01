import { useCallback, useEffect, useMemo, useState } from "react";
import { WelcomeScreen } from "./features/shared/components/WelcomeScreen";
import { useDoubleClickMaximize } from "./features/shared/hooks/useDoubleClickMaximize";
import { HomeScreen } from "./features/library/screens/HomeScreen";
import { NotesScreen } from "./features/library/screens/NotesScreen";
import { useLibrary } from "./features/library/hooks/useLibrary";
import { BookDetail } from "./features/book-detail/components/BookDetail";
import { BookReader } from "./features/reader/components/BookReader";
import {
  evictBookSession,
  prewarmBookSession,
} from "./features/reader/pdf/bookSessionCache";
import { evictCachedBookHighlight } from "./features/reader/highlights/useBookHighlight";
import { evictCachedBookNotes } from "./features/reader/notes/useBookNotes";
import { warmPdfJsEngine } from "./features/reader/pdf/pdfLoader";
import type { BookRecord } from "./features/library/services/libraryDb";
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
  useDoubleClickMaximize();

  const handleWelcomeComplete = useCallback(() => {
    setScreen("home");
  }, []);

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

  // Warm PDF worker on home screen and pre-open book session as soon as user views BookDetail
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

  const handleSelectBook = useCallback((book: BookRecord) => {
    prewarmBookSession(book);
    setSelectedBookId(book.id);
  }, []);

  const handleBackToHome = useCallback(() => {
    setSelectedBookId(null);
    setScreen("home");
  }, []);

  const handleOpenNotes = useCallback(() => {
    setSelectedBookId(null);
    setScreen("notes");
  }, []);

  const handleReadBook = useCallback((book: BookRecord) => {
    setReadingTarget({ bookId: book.id });
  }, []);

  const handleOpenBookNote = useCallback(
    (bookId: string, pageNumber: number, noteId: string) => {
      const targetBook = library.books.find((b) => b.id === bookId);
      if (targetBook) {
        prewarmBookSession(targetBook, pageNumber);
      }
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
