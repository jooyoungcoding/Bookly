import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { TocItem } from "../types/reader.types";
import "../styles/readerPage.css";

export interface ContentsSidebarProps {
  isOpen: boolean;
  toc: TocItem[];
  activeTocId: string | null;
  onSelectPage: (page: number) => void;
  onHoverPage?: (page: number) => void;
  onClose: () => void;
}

export function ContentsSidebar({
  isOpen,
  toc,
  activeTocId,
  onSelectPage,
  onHoverPage,
  onClose,
}: ContentsSidebarProps) {
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    activeItemRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeTocId, isOpen]);

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 ${
        isOpen
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0"
      }`}
    >
      <div onClick={onClose} className="absolute inset-0 bg-[#000000]/28" />

      <aside
        id="mobile-toc-sidebar"
        role="dialog"
        aria-modal={isOpen}
        aria-label="Table of contents"
        className={`absolute top-0 right-0 flex h-full w-[min(82vw,300px)] flex-col border-l border-[#000000]/10 bg-[#f5e5cc] pt-[calc(env(safe-area-inset-top,0px)+0.85rem)] pr-[calc(env(safe-area-inset-right,0px)+0.75rem)] pb-[calc(env(safe-area-inset-bottom,0px)+1rem)] pl-3.5 shadow-[-8px_0_24px_rgba(0,0,0,0.12)] transition-transform duration-200 ease-out select-none ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="mb-3 flex items-center justify-between px-2">
          <h2 className="m-0 text-left text-[12px] font-bold tracking-[0.08em] text-[#000000]/60 uppercase">
            CONTENTS
          </h2>

          <button
            type="button"
            aria-label="Close table of contents"
            onClick={onClose}
            tabIndex={isOpen ? 0 : -1}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/65 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:text-[#f56565] focus:ring-0 focus:outline-none"
          >
            <X className="h-[17px] w-[17px]" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="bookly-toc-scroll flex-1 overflow-y-auto pr-1">
          {toc.length === 0 ? (
            <p className="px-2 py-2 text-[13.5px] text-[#000000]/45">
              No table of contents
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {toc.map((item) => {
                const isActive = item.id === activeTocId;
                const indentPx = 8 + item.level * 14;

                return (
                  <li key={item.id}>
                    <button
                      ref={isActive ? activeItemRef : null}
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onMouseEnter={() => onHoverPage?.(item.page)}
                      onFocus={() => onHoverPage?.(item.page)}
                      onClick={() => onSelectPage(item.page)}
                      style={{ paddingLeft: `${indentPx}px` }}
                      className={`group flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-[6px] border-0 bg-transparent py-1.5 pr-2 text-left text-[14px] leading-[1.38] shadow-none ring-0 outline-none transition-colors duration-150 focus:ring-0 focus:outline-none ${
                        isActive
                          ? "font-medium text-[#f56565]"
                          : "font-normal text-[#000000]/82 hover:text-[#f56565] active:text-[#f56565]"
                      }`}
                    >
                      <span className="line-clamp-2 min-w-0 flex-1">
                        {item.title}
                      </span>
                      <span
                        className={`shrink-0 text-[13px] tabular-nums transition-colors duration-150 ${
                          isActive
                            ? "font-medium text-[#f56565]"
                            : "text-[#000000]/45 group-hover:text-[#f56565]"
                        }`}
                      >
                        {item.page}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
