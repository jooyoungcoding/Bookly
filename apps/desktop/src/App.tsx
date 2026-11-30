import { useCallback, useMemo, useState } from "react";
import { WelcomeScreen } from "./features/shared/components/WelcomeScreen";
import { useDoubleClickMaximize } from "./features/shared/hooks/useDoubleClickMaximize";
import { HomeScreen } from "./features/library/screens/HomeScreen";
import { useLibrary } from "./features/library/hooks/useLibrary";
import { BookDetail } from "./features/book-detail/components/BookDetail";
import type { BookRecord } from "./features/library/services/libraryDb";
import "./App.css";

type Screen = "welcome" | "home";

function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const library = useLibrary();
  useDoubleClickMaximize();

  const handleWelcomeComplete = useCallback(() => {
    setScreen("home");
  }, []);

  const selectedBook = useMemo(
    () => library.books.find((item) => item.id === selectedBookId) ?? null,
    [library.books, selectedBookId]
  );

  const handleSelectBook = useCallback((book: BookRecord) => {
    setSelectedBookId(book.id);
  }, []);

  const handleBackToHome = useCallback(() => {
    setSelectedBookId(null);
  }, []);

  const handleReadBook = useCallback(
    async (book: BookRecord) => {
      await library.markBookOpened(book.id);
    },
    [library]
  );

  const handleDeleteBook = useCallback(
    async (book: BookRecord) => {
      await library.deleteBook(book);
      setSelectedBookId(null);
    },
    [library]
  );

  if (screen === "welcome") {
    return <WelcomeScreen onComplete={handleWelcomeComplete} />;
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

  return <HomeScreen library={library} onSelectBook={handleSelectBook} />;
}

export default App;
