import { PencilLine } from "lucide-react";
import type { HighlightColor } from "../types/reader.types";

export interface HighlightTooltipProps {
  anchorRect: {
    left: number;
    top: number;
    width: number;
    bottom: number;
  };
  onSelectColor: (color: HighlightColor) => void;
  onAddNote: () => void;
}

const HIGHLIGHT_SWATCHES: Array<{ color: HighlightColor; label: string }> = [
  { color: "#AFE1AF", label: "Highlight green (#AFE1AF)" },
  { color: "#009fff", label: "Highlight blue (#009fff)" },
];

export function HighlightTooltip({
  anchorRect,
  onSelectColor,
  onAddNote,
}: HighlightTooltipProps) {
  const viewportW =
    typeof window !== "undefined" ? window.innerWidth : 1080;
  const rawCenterX = anchorRect.left + anchorRect.width / 2;
  const clampedX = Math.max(64, Math.min(viewportW - 64, rawCenterX));

  const placeBelow = anchorRect.top < 54;
  const posY = placeBelow ? anchorRect.bottom + 10 : anchorRect.top - 10;

  return (
    <div
      role="toolbar"
      aria-label="Highlight and note actions"
      data-highlight-tooltip
      data-no-maximize
      onMouseDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      style={{
        position: "fixed",
        left: `${clampedX}px`,
        top: `${posY}px`,
        transform: placeBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
      }}
      className="z-[70] flex items-center gap-2 rounded-full border-0 bg-[#ffffff] px-2.5 py-1.5 shadow-none ring-0 outline-none select-none"
    >
      {HIGHLIGHT_SWATCHES.map((swatch) => (
        <button
          key={swatch.color}
          type="button"
          data-no-maximize
          aria-label={swatch.label}
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onSelectColor(swatch.color);
          }}
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 p-0 shadow-none ring-0 outline-none focus:ring-0 focus:outline-none"
          style={{ backgroundColor: swatch.color }}
        />
      ))}

      <span
        aria-hidden="true"
        className="h-4 w-px shrink-0 bg-[#000000]/15"
      />

      <button
        type="button"
        data-no-maximize
        aria-label="Add note"
        onMouseDown={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onAddNote();
        }}
        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus:ring-0 focus:outline-none"
      >
        <PencilLine className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </button>

      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-0 bg-[#ffffff] shadow-none ring-0 ${
          placeBelow ? "-top-1" : "-bottom-1"
        }`}
      />
    </div>
  );
}
