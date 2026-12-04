import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  cleanBookTitle,
  fetchCanonicalBookMetadata,
  getCheckedMetadataBookIds,
  isUsableBookAuthor,
  markMetadataBookIdChecked,
  needsMetadataEnrichment,
} from "../../book-detail/services/openLibraryService";
import { evictBookSession } from "../../reader/pdf/bookSessionCache";
import {
  clearBookReadingStatusInDb,
  deleteBookFromDb,
  isBookInReadingProgress,
  listBooksFromDb,
  touchBookOpenedInDb,
  updateBookMetadataInDb,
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
  const inFlightEnrichRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshBooks = useCallback(async () => {
    try {
      const loaded = await listBooksFromDb();
      if (mountedRef.current) {
        setBooks(loaded);
      }
    } catch (err) {
      console.error("Failed to load library from SQLite:", err);
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refreshBooks();
  }, [refreshBooks]);

  // Background Open Library title & author enrichment for existing or batch-imported books
  useEffect(() => {
    if (books.length === 0) return;

    const checkedIds = getCheckedMetadataBookIds();
    const candidates = books.filter(
      (book) =>
        !checkedIds.has(book.id) &&
        !inFlightEnrichRef.current.has(book.id) &&
        needsMetadataEnrichment(book.title, book.author)
    );

    if (candidates.length === 0) return;

    for (const target of candidates) {
      inFlightEnrichRef.current.add(target.id);

      void (async () => {
        try {
          // Instant local filename cleanup so garbage prefixes disappear immediately
          const immediateCleanTitle = cleanBookTitle(target.title);
          const immediateCleanAuthor = isUsableBookAuthor(target.author)
            ? target.author
            : null;

          if (
            immediateCleanTitle !== target.title ||
            immediateCleanAuthor !== target.author
          ) {
            await updateBookMetadataInDb(target.id, {
              title: immediateCleanTitle,
              author: immediateCleanAuthor,
            });
            if (mountedRef.current) {
              setBooks((prev) =>
                prev.map((item) =>
                  item.id === target.id
                    ? {
                        ...item,
                        title: immediateCleanTitle,
                        author: immediateCleanAuthor,
                      }
                    : item
                )
              );
            }
          }

          // Fetch canonical accented title & author from Open Library + book catalogs
          const remote = await fetchCanonicalBookMetadata(
            target.title,
            immediateCleanAuthor
          );

          const finalTitle = remote.title || immediateCleanTitle;
          const finalAuthor = remote.author ?? immediateCleanAuthor;

          if (remote.networkOk && finalAuthor) {
            markMetadataBookIdChecked(target.id);
          }

          if (
            finalTitle !== immediateCleanTitle ||
            finalAuthor !== immediateCleanAuthor
          ) {
            await updateBookMetadataInDb(target.id, {
              title: finalTitle,
              author: finalAuthor,
            });
            if (mountedRef.current) {
              setBooks((prev) =>
                prev.map((item) =>
                  item.id === target.id
                    ? { ...item, title: finalTitle, author: finalAuthor }
                    : item
                )
              );
            }
          }
        } catch {
          // Retry on next session if offline
        } finally {
          inFlightEnrichRef.current.delete(target.id);
        }
      })();
    }
  }, [books]);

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
      evictBookSession(book.id);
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
