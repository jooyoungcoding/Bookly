import { ChevronLeft, TableOfContents } from "lucide-react";
import { PaperThemeToggle } from "../appearance/PaperThemeToggle";
import { FontSelectDropdown } from "../fonts/FontSelectDropdown";
import { FontSizeSelectDropdown } from "../fonts/FontSizeSelectDropdown";
import type { PaperTheme, ReaderFontId } from "../types/reader.types";

export interface ReaderHeaderProps {
  title: string;
  paperTheme: PaperTheme;
  fontId: ReaderFontId;
  fontSize: number;
  isTocOpen: boolean;
  onBack: () => void;
  onPaperThemeChange: (theme: PaperTheme) => void;
  onFontIdChange: (fontId: ReaderFontId) => void;
  onFontSizeChange: (sizePx: number) => void;
  onToggleToc: () => void;
}

export function ReaderHeader({
  title,
  paperTheme,
  fontId,
  fontSize,
  isTocOpen,
  onBack,
  onPaperThemeChange,
  onFontIdChange,
  onFontSizeChange,
  onToggleToc,
}: ReaderHeaderProps) {
  return (
    <header className="z-30 flex w-full shrink-0 items-center justify-between bg-[#f5e5cc] pt-[calc(env(safe-area-inset-top,0px)+0.55rem)] pr-[calc(env(safe-area-inset-right,0px)+0.875rem)] pb-2 pl-[calc(env(safe-area-inset-left,0px)+0.875rem)] select-none">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-2.5">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="-ml-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:opacity-75 focus:ring-0 focus:outline-none"
        >
          <ChevronLeft
            className="h-[18px] w-[18px]"
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </button>

        <h1 className="m-0 min-w-0 truncate text-[14.5px] font-bold tracking-tight text-[#000000]">
          {title}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <PaperThemeToggle
          paperTheme={paperTheme}
          onChange={onPaperThemeChange}
        />

        <span aria-hidden="true" className="h-3.5 w-px bg-[#000000]/12" />

        <FontSelectDropdown fontId={fontId} onChange={onFontIdChange} />

        <span aria-hidden="true" className="h-3.5 w-px bg-[#000000]/12" />

        <FontSizeSelectDropdown
          fontSize={fontSize}
          onChange={onFontSizeChange}
        />

        <span aria-hidden="true" className="h-3.5 w-px bg-[#000000]/12" />

        <button
          type="button"
          aria-label="Table of contents"
          aria-expanded={isTocOpen}
          aria-controls="mobile-toc-sidebar"
          onClick={onToggleToc}
          className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 shadow-none ring-0 outline-none transition-colors duration-150 focus:ring-0 focus:outline-none ${
            isTocOpen
              ? "text-[#f56565]"
              : "text-[#000000]/80 hover:text-[#f56565] active:text-[#f56565]"
          }`}
        >
          <TableOfContents
            className="h-[17px] w-[17px]"
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      </div>
    </header>
  );
}
