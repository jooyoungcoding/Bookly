import { useCallback, useEffect, useState } from "react";
import { BookOpen, ChevronLeft, Trash2 } from "lucide-react";
import {
  deleteBookNoteFromDb,
  evictCachedBookNotes,
  listAllNotesWithBooksFromDb,
} from "../../reader/notes/notes";
import type { BookNoteWithBook } from "../../reader/types/reader.types";

export interface NotesScreenProps {
  onBack: () => void;
  onSelectNote: (bookId: string, pageNumber: number, noteId: string) => void;
}

export function NotesScreen({ onBack, onSelectNote }: NotesScreenProps) {
  const [notes, setNotes] = useState<BookNoteWithBook[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadAllNotes = useCallback(async () => {
    setIsLoading(true);
    try {
      const items = await listAllNotesWithBooksFromDb();
      setNotes(items);
    } catch {
      // Ignore transient SQLite read error
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllNotes();
  }, [loadAllNotes]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onBack();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onBack]);

  const handleDeleteNote = async (note: BookNoteWithBook) => {
    evictCachedBookNotes(note.bookId);
    setNotes((prev) => prev.filter((item) => item.id !== note.id));
    await deleteBookNoteFromDb(note.id);
  };

  return (
    <div className="animate-fade-in flex min-h-dvh w-full flex-col bg-[#f5e5cc]">
      <header className="flex w-full items-center pt-[calc(env(safe-area-inset-top,0px)+1.25rem)] pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-3 pl-[calc(env(safe-area-inset-left,0px)+1.5rem)]">
        <button
          type="button"
          aria-label="Back to library"
          onClick={onBack}
          className="-ml-2 inline-flex h-9 w-9 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/85 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:opacity-75 focus:ring-0 focus:outline-none"
        >
          <ChevronLeft
            className="h-5 w-5"
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      </header>

      <main className="flex w-full flex-1 flex-col pt-1 pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] pl-[calc(env(safe-area-inset-left,0px)+1.5rem)]">
        <h1 className="m-0 mb-5 text-[24px] font-bold tracking-tight text-[#000000]">
          Notes
        </h1>

        {!isLoading && notes.length === 0 ? (
          <p className="mt-4 text-[14px] font-normal text-[#000000]/55">
            No saved notes yet.
          </p>
        ) : (
          <div className="grid max-w-[960px] grid-cols-1 gap-5 md:grid-cols-2">
            {notes.map((item) => (
              <div
                key={item.id}
                className="group relative border-0 bg-transparent p-0 shadow-none ring-0 outline-none"
              >
                <button
                  type="button"
                  onClick={() =>
                    onSelectNote(item.bookId, item.pageNumber, item.id)
                  }
                  className="flex w-full cursor-pointer items-start gap-3.5 border-0 bg-transparent p-0 pr-8 text-left shadow-none ring-0 outline-none focus:ring-0 focus:outline-none"
                >
                  <div className="aspect-[2/3] w-[52px] shrink-0 overflow-hidden border border-[#000000]/10 bg-[#ffffff] shadow-none ring-0">
                    {item.bookCoverData ? (
                      <img
                        src={item.bookCoverData}
                        alt={item.bookTitle}
                        draggable={false}
                        className="h-full w-full object-cover select-none"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <BookOpen
                          className="h-5 w-5 text-[#000000]/30"
                          strokeWidth={1.8}
                          aria-hidden="true"
                        />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="m-0 text-[15px] leading-snug font-bold break-words text-[#000000] transition-colors duration-150 group-hover:text-[#f56565]">
                      {item.noteText}
                    </p>

                    <p className="mt-1 mb-0 line-clamp-2 text-[12.5px] leading-relaxed font-normal text-[#000000]/60">
                      “{item.selectedText}”
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  aria-label="Delete note"
                  onClick={(event) => {
                    event.stopPropagation();
                    void handleDeleteNote(item);
                  }}
                  className="absolute top-0 right-0 inline-flex h-7 w-7 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/40 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:opacity-75 focus:ring-0 focus:outline-none"
                >
                  <Trash2
                    className="h-4 w-4"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
