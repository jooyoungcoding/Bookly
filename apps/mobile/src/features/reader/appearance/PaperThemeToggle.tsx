import type { PaperTheme } from "../types/reader.types";
import { PAPER_THEME_COLORS } from "./paperThemes";

export interface PaperThemeToggleProps {
  paperTheme: PaperTheme;
  onChange: (theme: PaperTheme) => void;
}

const THEME_OPTIONS: Array<{ id: PaperTheme; label: string }> = [
  { id: "vintage", label: "Old book paper (#E0C9A6)" },
  { id: "white", label: "White paper (#FFFFFF)" },
];

export function PaperThemeToggle({
  paperTheme,
  onChange,
}: PaperThemeToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Paper color"
      className="flex items-center gap-1.5"
    >
      {THEME_OPTIONS.map((option) => {
        const isActive = paperTheme === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={option.label}
            onClick={() => onChange(option.id)}
            className={`inline-flex h-5.5 w-5.5 cursor-pointer items-center justify-center rounded-full border p-[2px] shadow-none ring-0 outline-none transition-transform duration-150 active:scale-95 focus:ring-0 focus:outline-none ${
              isActive ? "border-[#f56565]" : "border-transparent"
            }`}
          >
            <span
              className="block h-full w-full rounded-full border-0"
              style={{ backgroundColor: PAPER_THEME_COLORS[option.id] }}
            />
          </button>
        );
      })}
    </div>
  );
}
