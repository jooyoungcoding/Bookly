import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  buildResolvedSelectionFromPoints,
  computePdfRectsForBlockSpan,
  hitTestPdfPointToBlockOffset,
  type BlockPoint,
  type ResolvedPageSelection,
} from "../highlights/highlightGeometry";
import {
  NOTE_HIGHLIGHT_COLOR,
  type BookHighlight,
  type BookNote,
  type NormalizedRect,
  type PageTextBlock,
  type PaperTheme,
} from "../types/reader.types";

export interface PdfCanvasPageRendererProps {
  bitmapUrl: string | null;
  pageNumber: number;
  paperTheme: PaperTheme;
  preserveCoverColors?: boolean;
  aspectRatio?: number;
  blocks?: PageTextBlock[];
  highlight?: BookHighlight | null;
  notes?: BookNote[];
  onSelectRange?: (selection: ResolvedPageSelection | null) => void;
}

function getPdfHighlightFill(color: BookHighlight["color"]): string {
  return color === "#009fff"
    ? "rgba(0, 159, 255, 0.45)"
    : "rgba(175, 225, 175, 0.85)";
}

export function PdfCanvasPageRenderer({
  bitmapUrl,
  pageNumber,
  paperTheme,
  preserveCoverColors = false,
  aspectRatio = 0.68,
  blocks,
  highlight = null,
  notes = [],
  onSelectRange,
}: PdfCanvasPageRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pageBoxRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const [naturalRatio, setNaturalRatio] = useState<number | null>(null);

  const dragAnchorRef = useRef<BlockPoint | null>(null);
  const [liveSelectionRects, setLiveSelectionRects] = useState<
    NormalizedRect[]
  >([]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [bitmapUrl]);

  // Clear temporary drag highlight when highlight is saved or page changes
  useEffect(() => {
    setLiveSelectionRects([]);
    dragAnchorRef.current = null;
  }, [pageNumber, highlight?.updatedAt]);

  useEffect(() => {
    const handleGlobalMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-highlight-tooltip]")) {
        return;
      }
      if (
        pageBoxRef.current &&
        target &&
        !pageBoxRef.current.contains(target)
      ) {
        setLiveSelectionRects([]);
      }
    };

    document.addEventListener("mousedown", handleGlobalMouseDown);
    return () => {
      document.removeEventListener("mousedown", handleGlobalMouseDown);
    };
  }, []);

  const pageHighlight =
    highlight && highlight.pageNumber === pageNumber ? highlight : null;

  const highlightRects = useMemo(() => {
    if (!pageHighlight) return [];
    if (blocks && blocks.length > 0) {
      const computed = computePdfRectsForBlockSpan(
        blocks,
        pageHighlight.startBlockIndex,
        pageHighlight.startCharOffset,
        pageHighlight.endBlockIndex,
        pageHighlight.endCharOffset
      );
      if (computed.length > 0) {
        return computed;
      }
    }
    return pageHighlight.pdfRects;
  }, [blocks, pageHighlight]);

  const hasSelectableBlocks = Boolean(
    blocks && blocks.some((b) => b.segments && b.segments.length > 0)
  );

  const getNormalizedCoords = useCallback(
    (clientX: number, clientY: number): { nx: number; ny: number; rect: DOMRect } | null => {
      const boxEl = pageBoxRef.current;
      if (!boxEl) return null;
      const rect = boxEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        nx: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        ny: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
        rect,
      };
    },
    []
  );

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || !blocks || !hasSelectableBlocks) return;
      const coords = getNormalizedCoords(event.clientX, event.clientY);
      if (!coords) return;

      const hit = hitTestPdfPointToBlockOffset(blocks, coords.nx, coords.ny);
      setLiveSelectionRects([]);
      onSelectRange?.(null);

      if (!hit) {
        dragAnchorRef.current = null;
        return;
      }

      dragAnchorRef.current = hit;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    [blocks, getNormalizedCoords, hasSelectableBlocks, onSelectRange]
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const anchor = dragAnchorRef.current;
      if (!anchor || !blocks) return;
      const coords = getNormalizedCoords(event.clientX, event.clientY);
      if (!coords) return;

      const currentHit = hitTestPdfPointToBlockOffset(
        blocks,
        coords.nx,
        coords.ny
      );
      if (!currentHit) return;

      const isOrdered =
        anchor.blockIndex < currentHit.blockIndex ||
        (anchor.blockIndex === currentHit.blockIndex &&
          anchor.charOffset <= currentHit.charOffset);
      const start = isOrdered ? anchor : currentHit;
      const end = isOrdered ? currentHit : anchor;

      const rects = computePdfRectsForBlockSpan(
        blocks,
        start.blockIndex,
        start.charOffset,
        end.blockIndex,
        end.charOffset
      );
      setLiveSelectionRects(rects);
    },
    [blocks, getNormalizedCoords]
  );

  const handlePointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const anchor = dragAnchorRef.current;
      dragAnchorRef.current = null;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      if (!anchor || !blocks) return;
      const coords = getNormalizedCoords(event.clientX, event.clientY);
      if (!coords) return;

      const endHit = hitTestPdfPointToBlockOffset(
        blocks,
        coords.nx,
        coords.ny
      );
      if (!endHit) {
        setLiveSelectionRects([]);
        return;
      }

      const resolved = buildResolvedSelectionFromPoints(
        pageNumber,
        blocks,
        anchor,
        endHit,
        coords.rect
      );

      if (!resolved) {
        setLiveSelectionRects([]);
        return;
      }

      setLiveSelectionRects(resolved.pdfRects);
      onSelectRange?.(resolved);
    },
    [blocks, getNormalizedCoords, onSelectRange, pageNumber]
  );

  const handleDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!blocks || !hasSelectableBlocks) return;
      event.stopPropagation();

      const coords = getNormalizedCoords(event.clientX, event.clientY);
      if (!coords) return;

      const hit = hitTestPdfPointToBlockOffset(blocks, coords.nx, coords.ny);
      if (!hit) return;

      const block = blocks[hit.blockIndex];
      if (!block || !block.text) return;

      let wordStart = hit.charOffset;
      let wordEnd = hit.charOffset;
      while (wordStart > 0 && !/\s/.test(block.text[wordStart - 1])) {
        wordStart -= 1;
      }
      while (wordEnd < block.text.length && !/\s/.test(block.text[wordEnd])) {
        wordEnd += 1;
      }

      if (wordEnd <= wordStart) return;

      const resolved = buildResolvedSelectionFromPoints(
        pageNumber,
        blocks,
        { blockIndex: hit.blockIndex, charOffset: wordStart },
        { blockIndex: hit.blockIndex, charOffset: wordEnd },
        coords.rect
      );
      if (!resolved) return;

      setLiveSelectionRects(resolved.pdfRects);
      onSelectRange?.(resolved);
    },
    [blocks, getNormalizedCoords, hasSelectableBlocks, onSelectRange, pageNumber]
  );

  const shouldBlendOntoVintage =
    paperTheme === "vintage" && !preserveCoverColors;

  const effectiveRatio = Math.max(
    0.35,
    Math.min(1.6, naturalRatio ?? aspectRatio ?? 0.68)
  );

  let boxWidth = containerSize.width;
  let boxHeight = containerSize.height;
  if (containerSize.width > 0 && containerSize.height > 0) {
    boxHeight = containerSize.height;
    boxWidth = boxHeight * effectiveRatio;
    if (boxWidth > containerSize.width) {
      boxWidth = containerSize.width;
      boxHeight = boxWidth / effectiveRatio;
    }
  }

  const hasMeasuredBox = boxWidth > 0 && boxHeight > 0;

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center overflow-hidden"
    >
      {!bitmapUrl ? (
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#000000]/15 border-t-[#000000]/55" />
      ) : (
        <div
          ref={pageBoxRef}
          data-book-page={pageNumber}
          data-page-mode="pdf"
          data-no-maximize={hasSelectableBlocks ? "" : undefined}
          onPointerDown={hasSelectableBlocks ? handlePointerDown : undefined}
          onPointerMove={hasSelectableBlocks ? handlePointerMove : undefined}
          onPointerUp={hasSelectableBlocks ? handlePointerUp : undefined}
          onDoubleClick={hasSelectableBlocks ? handleDoubleClick : undefined}
          className={`relative overflow-hidden select-none ${
            hasSelectableBlocks ? "cursor-text" : ""
          }`}
          style={
            hasMeasuredBox
              ? { width: `${boxWidth}px`, height: `${boxHeight}px` }
              : { width: "100%", height: "100%" }
          }
        >
          <img
            src={bitmapUrl}
            alt={`Page ${pageNumber}`}
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                setNaturalRatio(img.naturalWidth / img.naturalHeight);
              }
            }}
            className="pointer-events-none block h-full w-full object-contain select-none"
            style={{
              mixBlendMode: shouldBlendOntoVintage ? "multiply" : "normal",
            }}
          />

          {pageHighlight && highlightRects.length > 0 && (
            <div className="pointer-events-none absolute inset-0 z-10">
              {highlightRects.map((rect, idx) => (
                <div
                  key={`hl-${pageNumber}-${idx}`}
                  className="absolute rounded-[2px]"
                  style={{
                    left: `${rect.left * 100}%`,
                    top: `${rect.top * 100}%`,
                    width: `${rect.width * 100}%`,
                    height: `${rect.height * 100}%`,
                    backgroundColor: getPdfHighlightFill(pageHighlight.color),
                    mixBlendMode: "multiply",
                  }}
                />
              ))}
            </div>
          )}

          {notes
            .filter((n) => n.pageNumber === pageNumber)
            .map((note) =>
              note.pdfRects.map((rect, idx) => (
                <div
                  key={`note-${note.id}-${idx}`}
                  data-note-id={note.id}
                  className="absolute z-15 cursor-pointer rounded-[2px]"
                  style={{
                    left: `${rect.left * 100}%`,
                    top: `${rect.top * 100}%`,
                    width: `${rect.width * 100}%`,
                    height: `${rect.height * 100}%`,
                    backgroundColor: NOTE_HIGHLIGHT_COLOR,
                    mixBlendMode: "multiply",
                  }}
                />
              ))
            )}

          {liveSelectionRects.length > 0 && (
            <div className="pointer-events-none absolute inset-0 z-20">
              {liveSelectionRects.map((rect, idx) => (
                <div
                  key={`sel-${pageNumber}-${idx}`}
                  className="absolute rounded-[2px]"
                  style={{
                    left: `${rect.left * 100}%`,
                    top: `${rect.top * 100}%`,
                    width: `${rect.width * 100}%`,
                    height: `${rect.height * 100}%`,
                    backgroundColor: "rgba(0, 159, 255, 0.28)",
                    mixBlendMode: "multiply",
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
