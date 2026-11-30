import { useEffect, useRef, useState } from "react";
import {
  getCachedBookDetails,
  saveCachedBookDetails,
  type BookRecord,
} from "../../library/services/libraryDb";
import { fetchBookInfoFromOpenLibrary } from "../services/openLibraryService";

export interface BookDetailMetadata {
  author: string;
  genre: string;
  description: string | null;
  isLoading: boolean;
}

function getCleanInitialAuthor(author: string | null): string | null {
  if (!author) return null;
  const trimmed = author.trim();
  return trimmed.length > 3 ? trimmed : null;
}

export function useBookDetail(
  book: BookRecord,
  onMetadataUpdated?: () => Promise<void> | void
): BookDetailMetadata {
  const [author, setAuthor] = useState<string | null>(() =>
    getCleanInitialAuthor(book.author)
  );
  const [genre, setGenre] = useState<string | null>(null);
  const [description, setDescription] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const onMetadataUpdatedRef = useRef(onMetadataUpdated);
  onMetadataUpdatedRef.current = onMetadataUpdated;

  const bookRef = useRef(book);
  bookRef.current = book;

  useEffect(() => {
    const currentBook = bookRef.current;
    const controller = new AbortController();
    let cancelled = false;

    setAuthor(getCleanInitialAuthor(currentBook.author));
    setGenre(null);
    setDescription(null);
    setIsLoading(true);

    const loadDetails = async () => {
      try {
        const cached = await getCachedBookDetails(currentBook.id);
        if (cancelled) return;

        if (cached) {
          if (cached.author) setAuthor(cached.author);
          if (cached.genre) setGenre(cached.genre);
          if (cached.description) {
            setDescription(cached.description);
            setIsLoading(false);
            return;
          }
        }

        const remote = await fetchBookInfoFromOpenLibrary(
          currentBook.title,
          currentBook.author,
          {
            storedPath: currentBook.storedPath,
            format: currentBook.format,
            signal: controller.signal,
          }
        );
        if (cancelled) return;

        const resolvedAuthor =
          remote.author ||
          getCleanInitialAuthor(currentBook.author) ||
          currentBook.author;

        setAuthor(resolvedAuthor);
        setGenre(remote.genre);
        setDescription(remote.description);

        if (remote.description || remote.genre || remote.author) {
          await saveCachedBookDetails({
            bookId: currentBook.id,
            author: resolvedAuthor,
            genre: remote.genre,
            description: remote.description,
          });
        }

        if (remote.author && remote.author !== currentBook.author) {
          await onMetadataUpdatedRef.current?.();
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        console.error("Failed to fetch book details:", err);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadDetails();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [book.id]);

  return {
    author: author || book.author || "Unknown author",
    genre: genre || (isLoading ? "Loading..." : "General"),
    description,
    isLoading,
  };
}
