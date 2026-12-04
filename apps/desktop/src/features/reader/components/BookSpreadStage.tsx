import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PAPER_THEME_COLORS } from "../appearance/paperThemes";
import "../styles/pageTurn.css";
import type { ResolvedPageSelection } from "../highlights/highlightGeometry";
import type {
  BookHighlight,
  BookNote,
  ExtractedPageData,
  FlipState,
  PaperTheme,
  ReaderFontId,
  SpreadPages,
} from "../types/reader.types";
import { BookPageSurface } from "./BookPageSurface";

export interface BookSpreadStageProps {
  currentSpread: SpreadPages;
  flipState: FlipState | null;
  pageAspectRatio: number;
  paperTheme: PaperTheme;
  fontId: ReaderFontId;
  isFocusMode: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  spreadLabel: string;
  highlight?: BookHighlight | null;
  notes?: BookNote[];
  focusNoteId?: string | null;
  hasActiveSelection?: boolean;
  getExtractedPage: (pageNumber: number) => ExtractedPageData | null;
  getPageBitmap: (pageNumber: number) => string | null;
  onSelectRange?: (selection: ResolvedPageSelection | null) => void;
  onPageScroll?: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function BookSpreadStage({
  currentSpread,
  flipState,
  pageAspectRatio,
  paperTheme,
  fontId,
  isFocusMode,
  canGoPrev,
  canGoNext,
  spreadLabel,
  highlight = null,
  notes = [],
  focusNoteId = null,
  hasActiveSelection = false,
  getExtractedPage,
  getPageBitmap,
  onSelectRange,
  onPageScroll,
  onPrev,
  onNext,
}: BookSpreadStageProps) {
  const stageMeasureRef = useRef<HTMLDivElement>(null);
  const [stageBounds, setStageBounds] = useState({ width: 840, height: 520 });
  const focusPointerDownRef = useRef<{
    x: number;
    y: number;
    hadSelection: boolean;
  } | null>(null);

  useEffect(() => {
    const el = stageMeasureRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageBounds({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFocusMode]);

  const renderPage = (pageNumber: number | null) => {
    if (pageNumber === null) {
      return <div className="h-full w-full bg-transparent" />;
    }
    return (
      <BookPageSurface
        pageNumber={pageNumber}
        paperTheme={paperTheme}
        fontId={fontId}
        isFocusMode={isFocusMode}
        extractedPage={getExtractedPage(pageNumber)}
        bitmapUrl={getPageBitmap(pageNumber)}
        highlight={highlight}
        notes={notes}
        focusNoteId={focusNoteId}
        onSelectRange={onSelectRange}
        onPageScroll={onPageScroll}
      />
    );
  };

  const safeRatio = Math.max(0.54, Math.min(0.86, pageAspectRatio || 0.68));

  // Compute normal-mode spread dimensions consistently so cover and spreads share exact page size
  const maxBookHeight = Math.max(240, stageBounds.height);
  const maxBookWidth = Math.max(280, stageBounds.width);

  let singlePageHeight = maxBookHeight;
  let singlePageWidth = singlePageHeight * safeRatio;

  const fullSpreadTargetWidth = singlePageWidth * 2;
  if (fullSpreadTargetWidth > maxBookWidth) {
    const scale = maxBookWidth / fullSpreadTargetWidth;
    singlePageWidth *= scale;
    singlePageHeight *= scale;
  }

  const spreadWidthPx = Math.round(singlePageWidth * 2);
  const singleWidthPx = Math.round(singlePageWidth);
  const bookHeightPx = Math.round(singlePageHeight);

  const renderFlipLayers = (activeFlip: FlipState) => {
    const { direction, fromSpread, toSpread } = activeFlip;

    if (direction === "next") {
      const staticLeftPage = fromSpread.isSinglePage
        ? null
        : fromSpread.leftPage;
      const staticRightPage = toSpread.isSinglePage
        ? null
        : toSpread.rightPage;
      const leafFrontPage = fromSpread.rightPage ?? fromSpread.leftPage;
      const leafBackPage = toSpread.leftPage;

      return (
        <>
          <div className="absolute top-0 bottom-0 left-0 w-1/2 overflow-hidden">
            {renderPage(staticLeftPage)}
            {staticLeftPage !== null && (
              <div className="bookly-under-cover-shadow pointer-events-none absolute inset-0" />
            )}
          </div>

          <div className="absolute top-0 right-0 bottom-0 w-1/2 overflow-hidden">
            {renderPage(staticRightPage)}
            {staticRightPage !== null && (
              <div className="bookly-under-reveal-shadow pointer-events-none absolute inset-0" />
            )}
          </div>

          <div className="bookly-flip-leaf-next pointer-events-none absolute top-0 right-0 bottom-0 z-20 w-1/2">
            <div className="bookly-flip-face-front absolute inset-0 overflow-hidden shadow-md">
              {renderPage(leafFrontPage)}
              <div className="bookly-shade-front-next pointer-events-none absolute inset-0" />
            </div>

            <div className="bookly-flip-face-back absolute inset-0 overflow-hidden shadow-md">
              {renderPage(leafBackPage)}
              <div className="bookly-shade-back-next pointer-events-none absolute inset-0" />
            </div>
          </div>
        </>
      );
    }

    // direction === "prev"
    const staticLeftPage = toSpread.isSinglePage ? null : toSpread.leftPage;
    const staticRightPage = fromSpread.isSinglePage
      ? null
      : fromSpread.rightPage;
    const leafFrontPage = fromSpread.leftPage;
    const leafBackPage = toSpread.rightPage ?? toSpread.leftPage;

    return (
      <>
        <div className="absolute top-0 bottom-0 left-0 w-1/2 overflow-hidden">
          {renderPage(staticLeftPage)}
          {staticLeftPage !== null && (
            <div className="bookly-under-reveal-shadow pointer-events-none absolute inset-0 rotate-180" />
          )}
        </div>

        <div className="absolute top-0 right-0 bottom-0 w-1/2 overflow-hidden">
          {renderPage(staticRightPage)}
          {staticRightPage !== null && (
            <div className="bookly-under-cover-shadow pointer-events-none absolute inset-0 rotate-180" />
          )}
        </div>

        <div className="bookly-flip-leaf-prev pointer-events-none absolute top-0 bottom-0 left-0 z-20 w-1/2">
          <div className="bookly-flip-face-front absolute inset-0 overflow-hidden shadow-md">
            {renderPage(leafFrontPage)}
            <div className="bookly-shade-front-prev pointer-events-none absolute inset-0" />
          </div>

          <div className="bookly-flip-face-back absolute inset-0 overflow-hidden shadow-md">
            {renderPage(leafBackPage)}
            <div className="bookly-shade-back-prev pointer-events-none absolute inset-0" />
          </div>
        </div>
      </>
    );
  };

  if (isFocusMode) {
    return (
      <div
        onMouseDownCapture={(event) => {
          if (flipState !== null && event.button === 0) {
            event.preventDefault();
          }
        }}
        onPointerDownCapture={(event) => {
          if (event.button !== 0) {
            focusPointerDownRef.current = null;
            return;
          }
          const domSelectedText =
            window.getSelection()?.toString().trim() ?? "";
          focusPointerDownRef.current = {
            x: event.clientX,
            y: event.clientY,
            hadSelection: hasActiveSelection || domSelectedText.length > 0,
          };
        }}
        onPointerUpCapture={(event) => {
          const down = focusPointerDownRef.current;
          focusPointerDownRef.current = null;
          if (!down || event.button !== 0) return;

          const movedDistance = Math.hypot(
            event.clientX - down.x,
            event.clientY - down.y
          );
          if (movedDistance > 5) return;

          const domSelectedText =
            window.getSelection()?.toString().trim() ?? "";
          if (
            down.hadSelection ||
            hasActiveSelection ||
            domSelectedText.length > 0
          ) {
            return;
          }

          const targetEl =
            event.target instanceof Element ? event.target : null;
          if (
            targetEl?.closest(
              "[data-note-id], [data-highlight-tooltip], [data-page-scroll-hint]"
            )
          ) {
            return;
          }

          const rect = event.currentTarget.getBoundingClientRect();
          if (rect.width <= 0) return;
          const ratioX = (event.clientX - rect.left) / rect.width;

          if (ratioX <= 0.45) {
            if (canGoPrev) {
              onPrev();
            }
          } else if (ratioX >= 0.55) {
            if (canGoNext) {
              onNext();
            }
          }
        }}
        className="bookly-perspective-stage relative flex h-screen w-screen items-center justify-center overflow-hidden select-none"
        style={{ backgroundColor: PAPER_THEME_COLORS[paperTheme] }}
      >
        {flipState ? (
          <div className="relative h-full w-full">
            {renderFlipLayers(flipState)}
            <div className="bookly-spine-crease pointer-events-none absolute top-0 bottom-0 left-1/2 z-30 w-5 -translate-x-1/2" />
            <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-30 w-px bg-[#000000]/14" />
          </div>
        ) : currentSpread.isSinglePage ? (
          <div className="relative flex h-full w-full items-center justify-center">
            <div
              className="relative h-full overflow-hidden"
              style={{
                width: `min(100vw, calc(100vh * ${safeRatio}))`,
              }}
            >
              {renderPage(currentSpread.leftPage)}
            </div>
          </div>
        ) : (
          <div className="relative flex h-full w-full">
            <div className="relative h-full w-1/2 overflow-hidden">
              {renderPage(currentSpread.leftPage)}
            </div>
            <div className="relative h-full w-1/2 overflow-hidden">
              {renderPage(currentSpread.rightPage)}
            </div>
            <div className="bookly-spine-crease pointer-events-none absolute top-0 bottom-0 left-1/2 z-20 w-5 -translate-x-1/2" />
            <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-20 w-px bg-[#000000]/14" />
          </div>
        )}
      </div>
    );
  }

  // Standard windowed reader layout
  return (
    <div className="flex h-full min-w-0 flex-1 flex-col items-center justify-between px-2 pt-1 pb-4">
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
        {/* Left Navigation Arrow */}
        <div className="flex w-10 shrink-0 items-center justify-center">
          {canGoPrev && (
            <button
              type="button"
              data-no-maximize
              aria-label="Previous page"
              onClick={onPrev}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/80 transition-colors duration-150 hover:text-[#f56565] active:scale-95 focus:outline-none"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2} />
            </button>
          )}
        </div>

        {/* Center Book Stage */}
        <div
          ref={stageMeasureRef}
          className="bookly-perspective-stage relative flex h-full min-w-0 flex-1 items-center justify-center px-2 py-1"
        >
          {flipState ? (
            <div
              className="relative"
              style={{
                width: `${spreadWidthPx}px`,
                height: `${bookHeightPx}px`,
              }}
            >
              {renderFlipLayers(flipState)}
              <div className="bookly-spine-crease pointer-events-none absolute top-0 bottom-0 left-1/2 z-30 w-4 -translate-x-1/2" />
              <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-30 w-px bg-[#000000]/14" />
            </div>
          ) : currentSpread.isSinglePage ? (
            <div
              className="relative overflow-hidden border border-[#000000]/12 shadow-[0_6px_24px_rgba(0,0,0,0.06)]"
              style={{
                width: `${singleWidthPx}px`,
                height: `${bookHeightPx}px`,
              }}
            >
              {renderPage(currentSpread.leftPage)}
            </div>
          ) : (
            <div
              className="relative flex overflow-hidden border border-[#000000]/10 shadow-[0_6px_24px_rgba(0,0,0,0.06)]"
              style={{
                width: `${spreadWidthPx}px`,
                height: `${bookHeightPx}px`,
              }}
            >
              <div className="relative h-full w-1/2 overflow-hidden">
                {renderPage(currentSpread.leftPage)}
              </div>
              <div className="relative h-full w-1/2 overflow-hidden">
                {renderPage(currentSpread.rightPage)}
              </div>
              <div className="bookly-spine-crease pointer-events-none absolute top-0 bottom-0 left-1/2 z-20 w-4 -translate-x-1/2" />
              <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-20 w-px bg-[#000000]/14" />
            </div>
          )}
        </div>

        {/* Right Navigation Arrow */}
        <div className="flex w-10 shrink-0 items-center justify-center">
          {canGoNext && (
            <button
              type="button"
              data-no-maximize
              aria-label="Next page"
              onClick={onNext}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/80 transition-colors duration-150 hover:text-[#f56565] active:scale-95 focus:outline-none"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Page Indicator */}
      <div className="pt-2.5 text-center text-[12px] font-medium tracking-wide text-[#000000]/75 tabular-nums select-none">
        {spreadLabel}
      </div>
    </div>
  );
}
