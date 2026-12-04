import { Minus, Plus } from "lucide-react";

const MIN_FONT_SIZE_PX = 12;
const MAX_FONT_SIZE_PX = 28;
const FONT_SIZE_STEP_PX = 2;

export interface FontSizeSelectDropdownProps {
  fontSize: number;
  onChange: (sizePx: number) => void;
}

export function FontSizeSelectDropdown({
  fontSize,
  onChange,
}: FontSizeSelectDropdownProps) {
  const canDecrease = fontSize > MIN_FONT_SIZE_PX;
  const canIncrease = fontSize < MAX_FONT_SIZE_PX;

  const handleDecrease = () => {
    if (!canDecrease) return;
    onChange(Math.max(MIN_FONT_SIZE_PX, fontSize - FONT_SIZE_STEP_PX));
  };

  const handleIncrease = () => {
    if (!canIncrease) return;
    onChange(Math.min(MAX_FONT_SIZE_PX, fontSize + FONT_SIZE_STEP_PX));
  };

  return (
    <div
      role="group"
      aria-label="Font size"
      className="flex items-center gap-0.5"
    >
      <button
        type="button"
        aria-label="Decrease font size"
        disabled={!canDecrease}
        onClick={handleDecrease}
        className="inline-flex h-7 w-6 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:scale-95 active:text-[#f56565] disabled:cursor-default disabled:opacity-30 disabled:hover:text-[#000000]/80 focus:ring-0 focus:outline-none"
      >
        <Minus className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
      </button>

      <button
        type="button"
        aria-label="Increase font size"
        disabled={!canIncrease}
        onClick={handleIncrease}
        className="inline-flex h-7 w-6 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:scale-95 active:text-[#f56565] disabled:cursor-default disabled:opacity-30 disabled:hover:text-[#000000]/80 focus:ring-0 focus:outline-none"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
