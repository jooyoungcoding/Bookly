import { useEffect, useRef } from "react";
import type { TocItem } from "../types/reader.types";

export interface ContentsSidebarProps {
  toc: TocItem[];
  activeTocId: string | null;
  onSelectPage: (page: number) => void;
  onHoverPage?: (page: number) => void;
}

export function ContentsSidebar({
  toc,
  activeTocId,
  onSelectPage,
  onHoverPage,
}: ContentsSidebarProps) {
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeTocId]);

  return (
    <aside
      aria-label="Table of contents"
      className="flex h-full w-[244px] shrink-0 flex-col pt-1 pr-3 pb-5 pl-3 lg:w-[272px]"
    >
      <h2 className="mb-3.5 px-2 text-[12px] font-bold tracking-[0.08em] text-[#000000]/60 uppercase">
        CONTENTS
      </h2>

      <div className="bookly-toc-scroll flex-1 overflow-y-auto pr-2">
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
                    onMouseEnter={() => onHoverPage?.(item.page)}
                    onFocus={() => onHoverPage?.(item.page)}
                    onClick={() => onSelectPage(item.page)}
                    style={{ paddingLeft: `${indentPx}px` }}
                    className={`group flex w-full cursor-pointer items-baseline justify-between gap-3 rounded-[6px] border-0 bg-transparent py-1.5 pr-2 text-left text-[14px] leading-[1.38] transition-colors duration-150 focus:outline-none ${
                      isActive
                        ? "font-medium text-[#f56565]"
                        : "font-normal text-[#000000]/82 hover:text-[#f56565]"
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
  );
}
