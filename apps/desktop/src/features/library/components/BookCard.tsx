import { BookOpen } from "lucide-react";
import type { BookRecord } from "../services/libraryDb";

export interface BookCardProps {
  book: BookRecord;
  showProgress?: boolean;
  onSelect?: (book: BookRecord) => void;
}

export function BookCard({
  book,
  showProgress = false,
  onSelect,
}: BookCardProps) {
  const subtitle =
    book.author ||
    (book.totalPages ? `${book.totalPages} pages` : "");

  const clampedProgress = Math.max(0, Math.min(100, Math.round(book.progress)));

  return (
    <button
      type="button"
      onClick={() => onSelect?.(book)}
      className="group flex w-full cursor-pointer flex-col border-0 bg-transparent p-0 text-left shadow-none ring-0 outline-none focus:ring-0 focus:outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-none bg-[#ffffff]">
        {book.coverData ? (
          <img
            src={book.coverData}
            alt={book.title}
            draggable={false}
            className="h-full w-full object-cover select-none"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between p-3.5">
            <BookOpen
              className="h-6 w-6 text-[#000000]/25"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="line-clamp-3 text-xs font-semibold leading-snug text-[#000000]/85">
              {book.title}
            </p>
          </div>
        )}

        {showProgress && (
          <div className="absolute right-0 bottom-0 left-0 h-1 bg-[#000000]/10">
            <div
              className="h-full bg-[#009fff] transition-all duration-300"
              style={{ width: `${Math.max(clampedProgress, 4)}%` }}
            />
          </div>
        )}
      </div>

      <h3 className="mt-2.5 line-clamp-2 text-[13px] font-semibold leading-snug text-[#000000] transition-colors duration-150 group-hover:text-[#f56565]">
        {book.title}
      </h3>

      {(showProgress && clampedProgress > 0) || subtitle ? (
        <p className="mt-0.5 truncate text-[11px] font-normal text-[#000000]/55">
          {showProgress && clampedProgress > 0
            ? `${clampedProgress}% read`
            : subtitle}
        </p>
      ) : null}
    </button>
  );
}
