import { Maximize2, Minimize2 } from "lucide-react";

export interface FocusToggleButtonProps {
  isFocusMode: boolean;
  onToggle: () => void;
}

export function FocusToggleButton({
  isFocusMode,
  onToggle,
}: FocusToggleButtonProps) {
  return (
    <button
      type="button"
      data-no-maximize
      aria-label={isFocusMode ? "Exit full screen" : "Full screen focus"}
      title={isFocusMode ? "Exit full screen (Esc)" : "Full screen (F)"}
      onClick={onToggle}
      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/70 transition-colors duration-150 hover:text-[#f56565] focus:outline-none"
    >
      {isFocusMode ? (
        <Minimize2
          className="h-[16px] w-[16px]"
          strokeWidth={1.9}
          aria-hidden="true"
        />
      ) : (
        <Maximize2
          className="h-[16px] w-[16px]"
          strokeWidth={1.9}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
