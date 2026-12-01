import { ChevronLeft } from "lucide-react";
import { PaperThemeToggle } from "../appearance/PaperThemeToggle";
import { FocusToggleButton } from "../focus/FocusToggleButton";
import { FontSelectDropdown } from "../fonts/FontSelectDropdown";
import type { PaperTheme, ReaderFontId } from "../types/reader.types";

export interface ReaderHeaderProps {
  title: string;
  paperTheme: PaperTheme;
  fontId: ReaderFontId;
  isFocusMode: boolean;
  onBack: () => void;
  onPaperThemeChange: (theme: PaperTheme) => void;
  onFontIdChange: (fontId: ReaderFontId) => void;
  onToggleFocus: () => void;
}

export function ReaderHeader({
  title,
  paperTheme,
  fontId,
  isFocusMode,
  onBack,
  onPaperThemeChange,
  onFontIdChange,
  onToggleFocus,
}: ReaderHeaderProps) {
  return (
    <header className="flex h-13 w-full shrink-0 items-center justify-between px-5 select-none">
      <div className="flex min-w-0 items-center gap-3 pr-4">
        <button
          type="button"
          data-no-maximize
          aria-label="Back"
          onClick={onBack}
          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/80 transition-colors duration-150 hover:text-[#f56565] focus:outline-none"
        >
          <ChevronLeft
            className="h-[18px] w-[18px]"
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </button>

        <h1 className="m-0 truncate text-[16px] font-bold tracking-tight text-[#000000]">
          {title}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-3.5">
        <PaperThemeToggle
          paperTheme={paperTheme}
          onChange={onPaperThemeChange}
        />

        <span aria-hidden="true" className="h-3.5 w-px bg-[#000000]/12" />

        <FontSelectDropdown fontId={fontId} onChange={onFontIdChange} />

        <span aria-hidden="true" className="h-3.5 w-px bg-[#000000]/12" />

        <FocusToggleButton
          isFocusMode={isFocusMode}
          onToggle={onToggleFocus}
        />
      </div>
    </header>
  );
}
