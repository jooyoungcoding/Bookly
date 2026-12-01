export interface NoteHoverTooltipProps {
  noteText: string;
  anchorRect: {
    left: number;
    top: number;
    width: number;
    bottom: number;
  };
}

export function NoteHoverTooltip({
  noteText,
  anchorRect,
}: NoteHoverTooltipProps) {
  const viewportW =
    typeof window !== "undefined" ? window.innerWidth : 1080;
  const centerX = anchorRect.left + anchorRect.width / 2;
  const clampedX = Math.max(80, Math.min(viewportW - 80, centerX));

  const placeBelow = anchorRect.top < 64;
  const posY = placeBelow ? anchorRect.bottom + 8 : anchorRect.top - 8;

  return (
    <div
      role="tooltip"
      style={{
        position: "fixed",
        left: `${clampedX}px`,
        top: `${posY}px`,
        transform: placeBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
      }}
      className="pointer-events-none z-[75] max-w-[300px] rounded-[10px] border-0 bg-[#ffffff] px-3.5 py-2 text-left text-[13px] leading-snug font-medium break-words text-[#000000] shadow-none ring-0 outline-none select-none"
    >
      <span>{noteText}</span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-0 bg-[#ffffff] shadow-none ring-0 ${
          placeBelow ? "-top-1" : "-bottom-1"
        }`}
      />
    </div>
  );
}
