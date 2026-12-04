import { useEffect, useRef, useState } from "react";
import {
  FilePlus,
  FolderOpen,
  FolderPlus,
  Link,
  Loader2,
} from "lucide-react";

export interface ImportButtonProps {
  onImportFile?: () => void;
  onImportFolder?: () => void;
  onPasteUrl?: () => void;
  isImporting?: boolean;
  label?: string;
  align?: "start" | "center" | "end";
  className?: string;
}

export function ImportButton({
  onImportFile,
  onImportFolder,
  onPasteUrl,
  isImporting = false,
  label = "Import here",
  align = "center",
  className = "",
}: ImportButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (callback?: () => void) => {
    setIsOpen(false);
    callback?.();
  };

  const alignmentClass =
    align === "start"
      ? "left-0"
      : align === "end"
        ? "right-0"
        : "left-1/2 -translate-x-1/2";

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={isImporting}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border-0 bg-[#009fff] px-4 py-2.5 text-xs font-medium text-[#ffffff] shadow-none ring-0 outline-none transition-opacity duration-150 hover:opacity-90 active:opacity-80 disabled:cursor-wait disabled:opacity-70 focus:ring-0 focus:outline-none"
      >
        {isImporting ? (
          <Loader2
            className="h-4 w-4 animate-spin text-[#ffffff]"
            strokeWidth={2}
            aria-hidden="true"
          />
        ) : (
          <FolderPlus
            className="h-4 w-4 text-[#ffffff]"
            strokeWidth={2}
            aria-hidden="true"
          />
        )}
        <span>{isImporting ? "Importing..." : label}</span>
      </button>

      {isOpen && !isImporting && (
        <div
          role="menu"
          className={`animate-fade-in absolute top-full z-20 mt-2 flex min-w-[152px] flex-col rounded-[10px] border-0 bg-[#ffffff] py-1.5 shadow-none ring-0 outline-none ${alignmentClass}`}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onImportFile)}
            className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 py-2 text-left text-xs font-medium whitespace-nowrap text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus-visible:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
          >
            <FilePlus
              className="h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Import file</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onImportFolder)}
            className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 py-2 text-left text-xs font-medium whitespace-nowrap text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus-visible:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
          >
            <FolderOpen
              className="h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Import folder</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleSelect(onPasteUrl)}
            className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-3.5 py-2 text-left text-xs font-medium whitespace-nowrap text-[#000000]/80 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] focus-visible:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
          >
            <Link
              className="h-4 w-4 shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            <span>Paste URL</span>
          </button>
        </div>
      )}
    </div>
  );
}
