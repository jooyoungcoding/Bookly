import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, Trash2 } from "lucide-react";
import {
  isBookInReadingProgress,
  type BookRecord,
} from "../../library/services/libraryDb";
import { useBookDetail } from "../hooks/useBookDetail";
import { DeleteBookModal } from "./DeleteBookModal";

export interface BookDetailProps {
  book: BookRecord;
  onBack: () => void;
  onRead?: (book: BookRecord) => Promise<void> | void;
  onDelete?: (book: BookRecord) => Promise<void> | void;
  onMetadataUpdated?: () => Promise<void> | void;
}

export function BookDetail({
  book,
  onBack,
  onRead,
  onDelete,
  onMetadataUpdated,
}: BookDetailProps) {
  const { author, genre, description, isLoading } = useBookDetail(
    book,
    onMetadataUpdated
  );
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isReadingInProgress = isBookInReadingProgress(book);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isDeleting) return;
      if (isConfirmOpen) {
        setIsConfirmOpen(false);
        return;
      }
      onBack();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isConfirmOpen, isDeleting, onBack]);

  const handleConfirmDelete = async () => {
    if (isDeleting || !onDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(book);
    } finally {
      setIsDeleting(false);
      setIsConfirmOpen(false);
    }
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

      <main className="flex w-full flex-1 flex-col gap-7 pt-2 pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2.5rem)] pl-[calc(env(safe-area-inset-left,0px)+1.5rem)] md:flex-row md:items-start md:gap-12 md:pt-4">
        <div className="w-[176px] shrink-0 self-start sm:w-[208px] md:w-[248px]">
          <div className="aspect-[2/3] w-full overflow-hidden rounded-none border border-[#000000]/12 bg-[#ffffff]">
            {book.coverData ? (
              <img
                src={book.coverData}
                alt={book.title}
                draggable={false}
                className="h-full w-full object-cover select-none"
              />
            ) : (
              <div className="flex h-full w-full flex-col justify-between p-4">
                <BookOpen
                  className="h-7 w-7 text-[#000000]/25"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="line-clamp-4 text-sm font-semibold leading-snug text-[#000000]/85">
                  {book.title}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1 text-left">
          <h1 className="text-[24px] leading-tight font-bold tracking-tight text-[#000000] md:text-[28px]">
            {book.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-start gap-x-10 gap-y-3.5 md:mt-5 md:gap-x-14">
            <div>
              <p className="text-[12px] font-bold tracking-wider text-[#000000]/55 uppercase md:text-[13px]">
                AUTHOR
              </p>
              <p className="mt-1 text-[16px] leading-snug font-normal text-[#000000] md:mt-1.5 md:text-[18px]">
                {author}
              </p>
            </div>

            <div>
              <p className="text-[12px] font-bold tracking-wider text-[#000000]/55 uppercase md:text-[13px]">
                GENRE
              </p>
              <p className="mt-1 text-[16px] leading-snug font-normal text-[#000000] md:mt-1.5 md:text-[18px]">
                {genre}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3.5 md:mt-6">
            <button
              type="button"
              onClick={() => void onRead?.(book)}
              className="inline-flex h-11 min-w-[144px] cursor-pointer items-center justify-center gap-2.5 rounded-[11px] border-0 bg-[#009fff] px-6 text-[14px] font-bold text-[#ffffff] shadow-none ring-0 outline-none transition-opacity duration-150 hover:opacity-90 active:opacity-80 focus:ring-0 focus:outline-none"
            >
              <BookOpen
                className="h-[18px] w-[18px] text-[#ffffff]"
                strokeWidth={2.5}
                aria-hidden="true"
              />
              <span>{isReadingInProgress ? "Continue" : "Read"}</span>
            </button>

            <button
              type="button"
              disabled={isDeleting}
              aria-label="Delete book"
              onClick={() => setIsConfirmOpen(true)}
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-[11px] border-0 bg-[#f4dbb8] font-bold text-[#000000] shadow-none ring-0 outline-none transition-colors duration-150 hover:bg-[#f56565] hover:text-[#ffffff] active:bg-[#f56565] active:text-[#ffffff] active:opacity-85 disabled:cursor-wait disabled:opacity-50 focus:ring-0 focus:outline-none"
            >
              <Trash2
                className="h-[18px] w-[18px]"
                strokeWidth={2.5}
                aria-hidden="true"
              />
            </button>
          </div>

          <div className="mt-6 max-w-[660px] md:mt-7">
            {isLoading && !description ? (
              <div className="space-y-2.5 pt-1">
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#000000]/8" />
                <div className="h-3.5 w-full animate-pulse rounded bg-[#000000]/8" />
                <div className="h-3.5 w-11/12 animate-pulse rounded bg-[#000000]/8" />
                <div className="h-3.5 w-4/5 animate-pulse rounded bg-[#000000]/8" />
              </div>
            ) : description ? (
              <p className="line-clamp-8 text-[14px] leading-[1.75] font-normal whitespace-pre-line text-[#000000]/85 select-text">
                {description}
              </p>
            ) : (
              <p className="text-[14px] leading-[1.75] font-normal text-[#000000]/50">
                No synopsis available on Open Library for this title.
              </p>
            )}
          </div>
        </div>
      </main>

      <DeleteBookModal
        isOpen={isConfirmOpen}
        bookTitle={book.title}
        isDeleting={isDeleting}
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
