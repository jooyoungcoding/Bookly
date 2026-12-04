import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ReaderFontId } from "../types/reader.types";
import {
  getReaderFontOption,
  READER_FONT_OPTIONS,
} from "./readerFontCatalog";
import "./readerFonts.css";

export interface FontSelectDropdownProps {
  fontId: ReaderFontId;
  onChange: (fontId: ReaderFontId) => void;
}

export function FontSelectDropdown({
  fontId,
  onChange,
}: FontSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeOption = getReaderFontOption(fontId);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative flex items-center">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select reader font"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex h-7 cursor-pointer items-center gap-1 border-0 bg-transparent px-0.5 py-0 text-[12.5px] font-medium whitespace-nowrap shadow-none ring-0 outline-none transition-colors duration-150 focus:ring-0 focus:outline-none ${
          isOpen
            ? "text-[#f56565]"
            : "text-[#000000]/80 hover:text-[#f56565] active:text-[#f56565]"
        }`}
      >
        <span className="max-w-[78px] truncate sm:max-w-[130px]">
          {activeOption.label}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180" : ""
          }`}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Reader fonts"
          className="animate-fade-in absolute top-full right-0 z-50 mt-2 flex min-w-[186px] flex-col rounded-[10px] border border-[#000000]/10 bg-[#ffffff] py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] ring-0 outline-none"
        >
          {READER_FONT_OPTIONS.map((option) => {
            const isActive = option.id === fontId;
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => {
                  onChange(option.id);
                  setIsOpen(false);
                }}
                style={{
                  fontFamily: option.cssFamily,
                  fontStyle: option.fontStyle,
                }}
                className={`flex w-full cursor-pointer items-center border-0 bg-transparent px-3.5 py-2 text-left text-[13.5px] font-normal whitespace-nowrap shadow-none ring-0 outline-none transition-colors duration-150 focus:ring-0 focus:outline-none ${
                  isActive
                    ? "text-[#f56565]"
                    : "text-[#000000]/82 hover:text-[#f56565] active:text-[#f56565]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
