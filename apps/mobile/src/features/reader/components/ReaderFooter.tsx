import { ChevronLeft, ChevronRight } from "lucide-react";

export interface ReaderFooterProps {
  currentPage: number;
  totalPages: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
}

export function ReaderFooter({
  currentPage,
  totalPages,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
}: ReaderFooterProps) {
  return (
    <footer className="z-30 flex w-full shrink-0 items-center justify-center bg-[#f5e5cc] pt-1.5 pr-[calc(env(safe-area-inset-right,0px)+0.875rem)] pb-[calc(env(safe-area-inset-bottom,0px)+0.55rem)] pl-[calc(env(safe-area-inset-left,0px)+0.875rem)] select-none">
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label="Previous page"
          disabled={!canGoPrev}
          onClick={onPrev}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#000000]/80 shadow-none ring-0 outline-none transition-all duration-150 hover:text-[#f56565] active:scale-95 active:opacity-75 focus:ring-0 focus:outline-none disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-[#000000]/80 disabled:active:scale-100"
        >
          <ChevronLeft
            className="h-[19px] w-[19px]"
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </button>

        <span
          aria-live="polite"
          aria-label={`Page ${currentPage} of ${totalPages}`}
          className="min-w-[64px] text-center text-[13px] leading-none font-medium text-[#000000]/75 tabular-nums"
        >
          {currentPage}/{totalPages}
        </span>

        <button
          type="button"
          aria-label="Next page"
          disabled={!canGoNext}
          onClick={onNext}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#000000]/80 shadow-none ring-0 outline-none transition-all duration-150 hover:text-[#f56565] active:scale-95 active:opacity-75 focus:ring-0 focus:outline-none disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-[#000000]/80 disabled:active:scale-100"
        >
          <ChevronRight
            className="h-[19px] w-[19px]"
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </button>
      </div>
    </footer>
  );
}
