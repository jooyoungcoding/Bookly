import { BookOpen, Trash2 } from "lucide-react";
import { isUsableBookAuthor } from "../../book-detail/services/openLibraryService";
import type { BookRecord } from "../services/libraryDb";

export interface BookCardProps {
  book: BookRecord;
  onSelect?: (book: BookRecord) => void;
  onRemove?: (book: BookRecord) => void;
}

export function BookCard({ book, onSelect, onRemove }: BookCardProps) {
  const subtitle = isUsableBookAuthor(book.author) ? book.author : "";

  return (
    <div className="group relative flex w-full flex-col">
      {onRemove && (
        <button
          type="button"
          data-no-maximize
          aria-label={`Remove ${book.title} from reading`}
          onClick={(event) => {
            event.stopPropagation();
            onRemove(book);
          }}
          className="absolute top-2 left-2 z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] border-0 bg-[#f4dbb8]/95 p-0 text-[#000000] opacity-0 shadow-xs transition-all duration-150 group-hover:opacity-100 hover:bg-[#f56565] hover:text-[#ffffff] focus-visible:opacity-100 active:scale-95 focus:outline-none"
        >
          <Trash2 className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onClick={() => onSelect?.(book)}
        className="flex w-full cursor-pointer flex-col border-0 bg-transparent p-0 text-left shadow-none ring-0 outline-none focus:ring-0 focus:outline-none"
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
        </div>

        <h3 className="mt-2.5 line-clamp-2 text-[13px] font-semibold leading-snug text-[#000000] transition-colors duration-150 group-hover:text-[#f56565]">
          {book.title}
        </h3>

        {subtitle ? (
          <p className="mt-0.5 truncate text-[11px] font-normal text-[#000000]/55">
            {subtitle}
          </p>
        ) : null}
      </button>
    </div>
  );
}
