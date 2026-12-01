import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { evictBookSession } from "../../reader/pdf/bookSessionCache";
import {
  clearBookReadingStatusInDb,
  deleteBookFromDb,
  isBookInReadingProgress,
  listBooksFromDb,
  touchBookOpenedInDb,
  type BookRecord,
} from "../services/libraryDb";

export interface LibraryState {
  books: BookRecord[];
  leftOnReadBooks: BookRecord[];
  isLoading: boolean;
  refreshBooks: () => Promise<void>;
  markBookOpened: (bookId: string) => Promise<void>;
  removeFromLeftOnRead: (bookId: string) => Promise<void>;
  deleteBook: (book: BookRecord) => Promise<void>;
}

export function useLibrary(): LibraryState {
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshBooks = useCallback(async () => {
    try {
      const loaded = await listBooksFromDb();
      setBooks(loaded);
    } catch (err) {
      console.error("Failed to load library from SQLite:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBooks();
  }, [refreshBooks]);

  const leftOnReadBooks = useMemo(() => {
    return books
      .filter(isBookInReadingProgress)
      .sort(
        (a, b) =>
          (b.lastOpenedAt ?? b.createdAt) - (a.lastOpenedAt ?? a.createdAt)
      );
  }, [books]);

  const markBookOpened = useCallback(
    async (bookId: string) => {
      try {
        await touchBookOpenedInDb(bookId);
        await refreshBooks();
      } catch (err) {
        console.error("Failed to update last_opened_at:", err);
      }
    },
    [refreshBooks]
  );

  const removeFromLeftOnRead = useCallback(
    async (bookId: string) => {
      try {
        evictBookSession(bookId);
        await clearBookReadingStatusInDb(bookId);
        await refreshBooks();
      } catch (err) {
        console.error("Failed to clear reading status:", err);
      }
    },
    [refreshBooks]
  );

  const deleteBook = useCallback(
    async (book: BookRecord) => {
      await deleteBookFromDb(book.id);
      const otherUsesSameFile = books.some(
        (item) => item.id !== book.id && item.storedPath === book.storedPath
      );
      if (!otherUsesSameFile && book.storedPath) {
        try {
          await invoke("remove_stored_book", { storedPath: book.storedPath });
        } catch {
          // Ignore file removal error if binary was not restarted yet
        }
      }
      await refreshBooks();
    },
    [books, refreshBooks]
  );

  return {
    books,
    leftOnReadBooks,
    isLoading,
    refreshBooks,
    markBookOpened,
    removeFromLeftOnRead,
    deleteBook,
  };
}
