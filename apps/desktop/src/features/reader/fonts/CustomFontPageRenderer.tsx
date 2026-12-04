import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown } from "lucide-react";
import {
  NOTE_HIGHLIGHT_COLOR,
  type BookHighlight,
  type BookNote,
  type HighlightColor,
  type PageTextBlock,
  type PaperTheme,
  type ReaderFontId,
} from "../types/reader.types";
import "../styles/pageTurn.css";
import { getReaderFontOption } from "./readerFontCatalog";
import "./readerFonts.css";

const MIN_READER_FONT_PX = 13.5;
const MAX_READER_FONT_PX = 24;

export interface CustomFontPageRendererProps {
  blocks: PageTextBlock[];
  pageNumber: number;
  paperTheme?: PaperTheme;
  fontId: ReaderFontId;
  isFocusMode: boolean;
  highlight?: BookHighlight | null;
  notes?: BookNote[];
  focusNoteId?: string | null;
  onPageScroll?: () => void;
}

function getPaperBottomFadeGradient(paperTheme: PaperTheme): string {
  return paperTheme === "white"
    ? "linear-gradient(to bottom, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.96) 90%)"
    : "linear-gradient(to bottom, rgba(224, 201, 166, 0) 0%, rgba(224, 201, 166, 0.96) 90%)";
}

function getOffsetWithinViewport(
  el: HTMLElement,
  viewportEl: HTMLElement
): { top: number; bottom: number } {
  let top = 0;
  let curr: HTMLElement | null = el;
  while (curr && curr !== viewportEl) {
    top += curr.offsetTop;
    curr = curr.offsetParent as HTMLElement | null;
  }
  return { top, bottom: top + el.offsetHeight };
}

interface NoteBlockSpan {
  noteId: string;
  start: number;
  end: number;
}

function getHighlightBackground(color: HighlightColor): string {
  return color === "#009fff"
    ? "rgba(0, 159, 255, 0.45)"
    : "rgba(175, 225, 175, 0.85)";
}

function renderRichBlockContent(
  block: PageTextBlock,
  isBlockBold: boolean,
  highlightRange: { start: number; end: number } | null,
  highlightColor: HighlightColor | null,
  noteRanges: NoteBlockSpan[]
): React.ReactNode {
  const textLen = block.text.length;
  if (textLen === 0) return null;

  const hasStyleSpans = block.styleSpans && block.styleSpans.length > 0;
  if (!hasStyleSpans && !highlightRange && noteRanges.length === 0) {
    return block.text;
  }

  const cutPoints = new Set<number>([0, textLen]);
  if (hasStyleSpans) {
    for (const sp of block.styleSpans) {
      cutPoints.add(Math.max(0, Math.min(textLen, sp.charStart)));
      cutPoints.add(Math.max(0, Math.min(textLen, sp.charEnd)));
    }
  }
  if (highlightRange) {
    cutPoints.add(Math.max(0, Math.min(textLen, highlightRange.start)));
    cutPoints.add(Math.max(0, Math.min(textLen, highlightRange.end)));
  }
  for (const nr of noteRanges) {
    cutPoints.add(Math.max(0, Math.min(textLen, nr.start)));
    cutPoints.add(Math.max(0, Math.min(textLen, nr.end)));
  }

  const sortedCuts = [...cutPoints].sort((a, b) => a - b);
  const nodes: React.ReactNode[] = [];

  for (let i = 0; i < sortedCuts.length - 1; i += 1) {
    const start = sortedCuts[i];
    const end = sortedCuts[i + 1];
    if (end <= start) continue;

    const sliceText = block.text.slice(start, end);
    let spanBold = false;
    let spanItalic = false;

    if (hasStyleSpans) {
      for (const sp of block.styleSpans) {
        if (sp.charStart < end && sp.charEnd > start) {
          if (sp.bold) spanBold = true;
          if (sp.italic) spanItalic = true;
        }
      }
    }

    let coveringNoteId: string | null = null;
    for (let nIdx = noteRanges.length - 1; nIdx >= 0; nIdx -= 1) {
      const nr = noteRanges[nIdx];
      if (start >= nr.start && end <= nr.end) {
        coveringNoteId = nr.noteId;
        break;
      }
    }

    const isHighlighted =
      highlightRange !== null &&
      highlightColor !== null &&
      start >= highlightRange.start &&
      end <= highlightRange.end;

    const needBold = spanBold && !isBlockBold;
    const needItalic = spanItalic && !block.isItalicBlock;

    if (!coveringNoteId && !isHighlighted && !needBold && !needItalic) {
      nodes.push(sliceText);
      continue;
    }

    const backgroundColor = coveringNoteId
      ? NOTE_HIGHLIGHT_COLOR
      : isHighlighted && highlightColor
        ? getHighlightBackground(highlightColor)
        : undefined;

    const inlineStyle: React.CSSProperties = {
      fontWeight: needBold ? 700 : undefined,
      fontStyle: needItalic ? "italic" : undefined,
      backgroundColor,
    };

    if (coveringNoteId || isHighlighted) {
      nodes.push(
        <mark
          key={`r-${start}-${end}`}
          data-note-id={coveringNoteId ?? undefined}
          data-reading-highlight={isHighlighted ? "true" : undefined}
          className={`rounded-[3px] px-0 py-[1px] text-inherit ${
            coveringNoteId ? "cursor-pointer" : ""
          }`}
          style={inlineStyle}
        >
          {sliceText}
        </mark>
      );
    } else {
      nodes.push(
        <span key={`r-${start}-${end}`} style={inlineStyle}>
          {sliceText}
        </span>
      );
    }
  }

  return nodes;
}

export function CustomFontPageRenderer({
  blocks,
  pageNumber,
  paperTheme = "vintage",
  fontId,
  isFocusMode,
  highlight = null,
  notes = [],
  focusNoteId = null,
  onPageScroll,
}: CustomFontPageRendererProps) {
  const pageRootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const prevPageRef = useRef<number>(pageNumber);
  const prevFocusNoteIdRef = useRef<string | null>(focusNoteId);
  const userScrolledRef = useRef(false);
  const programmaticScrollTopRef = useRef<number | null>(null);

  const [fontReadyTick, setFontReadyTick] = useState(0);
  const [showBottomFade, setShowBottomFade] = useState(false);

  const fontOption = getReaderFontOption(fontId);

  const pageHighlight =
    highlight && highlight.pageNumber === pageNumber ? highlight : null;
  const pageNotes = useMemo(
    () => notes.filter((n) => n.pageNumber === pageNumber),
    [notes, pageNumber]
  );

  const syncBottomFade = useCallback(() => {
    const viewportEl = viewportRef.current;
    if (!viewportEl) return;
    const overflows = viewportEl.dataset.pageScrollable === "true";
    const hasMoreBelow =
      overflows &&
      viewportEl.scrollTop + viewportEl.clientHeight <
        viewportEl.scrollHeight - 3;
    setShowBottomFade((prev) => (prev === hasMoreBelow ? prev : hasMoreBelow));
  }, []);

  const fitTextToPage = useCallback((): boolean => {
    const viewportEl = viewportRef.current;
    const contentEl = contentRef.current;
    if (!viewportEl || !contentEl) return false;

    const savedScrollTop = viewportEl.scrollTop;
    viewportEl.style.overflowY = "hidden";

    const availableHeight = viewportEl.clientHeight;
    if (availableHeight <= 0) {
      viewportEl.dataset.pageScrollable = "false";
      return false;
    }

    const baseFontPx = Math.max(
      MIN_READER_FONT_PX,
      Math.min(
        MAX_READER_FONT_PX,
        availableHeight * (isFocusMode ? 0.026 : 0.0272)
      )
    );

    contentEl.style.fontSize = `${baseFontPx}px`;

    if (contentEl.scrollHeight <= availableHeight + 1) {
      viewportEl.dataset.pageScrollable = "false";
      return false;
    }

    contentEl.style.fontSize = `${MIN_READER_FONT_PX}px`;
    if (contentEl.scrollHeight > availableHeight + 1) {
      viewportEl.style.overflowY = "auto";
      viewportEl.dataset.pageScrollable = "true";
      if (savedScrollTop > 0) {
        const clamped = Math.min(
          savedScrollTop,
          Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight)
        );
        if (Math.abs(viewportEl.scrollTop - clamped) > 1) {
          programmaticScrollTopRef.current = clamped;
          viewportEl.scrollTop = clamped;
        }
      }
      return true;
    }

    let low = MIN_READER_FONT_PX;
    let high = baseFontPx;
    let best = low;

    for (let step = 0; step < 10; step += 1) {
      const mid = (low + high) / 2;
      contentEl.style.fontSize = `${mid}px`;
      if (contentEl.scrollHeight <= availableHeight) {
        best = mid;
        low = mid;
      } else {
        high = mid;
      }
    }

    contentEl.style.fontSize = `${best}px`;
    viewportEl.dataset.pageScrollable = "false";
    return false;
  }, [isFocusMode]);

  const scrollActiveMarkerIntoView = useCallback(() => {
    const viewportEl = viewportRef.current;
    const contentEl = contentRef.current;
    if (!viewportEl || !contentEl) return;
    if (viewportEl.dataset.pageScrollable !== "true") return;
    if (userScrolledRef.current) return;

    const matchedFocusNote = focusNoteId
      ? (pageNotes.find((n) => n.id === focusNoteId) ?? null)
      : null;

    let markEls: HTMLElement[] = [];
    if (matchedFocusNote) {
      markEls = Array.from(
        contentEl.querySelectorAll<HTMLElement>("mark[data-note-id]")
      ).filter((el) => el.dataset.noteId === matchedFocusNote.id);
    } else if (pageHighlight) {
      markEls = Array.from(
        contentEl.querySelectorAll<HTMLElement>(
          'mark[data-reading-highlight="true"]'
        )
      );
    } else if (pageNotes.length > 0) {
      const targetNote = pageNotes[pageNotes.length - 1];
      markEls = Array.from(
        contentEl.querySelectorAll<HTMLElement>("mark[data-note-id]")
      ).filter((el) => el.dataset.noteId === targetNote.id);
    }

    if (markEls.length === 0) return;

    let spanTop = Number.POSITIVE_INFINITY;
    let spanBottom = 0;
    for (const markEl of markEls) {
      const box = getOffsetWithinViewport(markEl, viewportEl);
      spanTop = Math.min(spanTop, box.top);
      spanBottom = Math.max(spanBottom, box.bottom);
    }

    const viewH = viewportEl.clientHeight;
    const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewH);
    if (viewH <= 0 || maxScrollTop <= 0) return;

    const currentTop = viewportEl.scrollTop;
    const currentBottom = currentTop + viewH;
    const topThreshold = currentTop > 0 ? currentTop + 8 : 0;
    const bottomThreshold =
      currentTop >= maxScrollTop - 1
        ? viewportEl.scrollHeight
        : currentBottom - 12;

    const isFullyVisible =
      spanTop >= topThreshold && spanBottom <= bottomThreshold;

    if (!isFullyVisible) {
      const spanHeight = Math.max(0, spanBottom - spanTop);
      const rawTargetTop =
        spanHeight >= viewH * 0.72
          ? spanTop - 18
          : spanTop - (viewH - spanHeight) * 0.36;
      const nextScrollTop = Math.round(
        Math.max(0, Math.min(maxScrollTop, rawTargetTop))
      );

      if (Math.abs(viewportEl.scrollTop - nextScrollTop) > 1) {
        programmaticScrollTopRef.current = nextScrollTop;
        viewportEl.scrollTop = nextScrollTop;
      }
    }
  }, [focusNoteId, pageHighlight, pageNotes]);

  useLayoutEffect(() => {
    const viewportEl = viewportRef.current;
    if (prevPageRef.current !== pageNumber) {
      prevPageRef.current = pageNumber;
      userScrolledRef.current = false;
      if (viewportEl && viewportEl.scrollTop !== 0) {
        programmaticScrollTopRef.current = 0;
        viewportEl.scrollTop = 0;
      }
    }

    const overflows = fitTextToPage();
    if (!overflows && viewportEl && viewportEl.scrollTop !== 0) {
      programmaticScrollTopRef.current = 0;
      viewportEl.scrollTop = 0;
    }
  }, [blocks, pageNumber, fontId, fontReadyTick, fitTextToPage]);

  useLayoutEffect(() => {
    if (prevFocusNoteIdRef.current !== focusNoteId) {
      prevFocusNoteIdRef.current = focusNoteId;
      if (focusNoteId) {
        userScrolledRef.current = false;
      }
    }

    scrollActiveMarkerIntoView();
    syncBottomFade();
  }, [
    blocks,
    pageNumber,
    fontId,
    fontReadyTick,
    focusNoteId,
    scrollActiveMarkerIntoView,
    syncBottomFade,
  ]);

  useEffect(() => {
    let active = true;
    if (typeof document !== "undefined" && "fonts" in document) {
      void Promise.allSettled([
        document.fonts.load(`400 16px ${fontOption.cssFamily}`),
        document.fonts.load(`italic 400 16px ${fontOption.cssFamily}`),
        document.fonts.load(`700 16px ${fontOption.cssFamily}`),
      ]).then(() => {
        if (active) {
          setFontReadyTick((prev) => prev + 1);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [fontOption.cssFamily]);

  const scrollActiveMarkerRef = useRef(scrollActiveMarkerIntoView);
  scrollActiveMarkerRef.current = scrollActiveMarkerIntoView;

  useEffect(() => {
    const rootEl = pageRootRef.current;
    if (!rootEl) return;

    const observer = new ResizeObserver(() => {
      const overflows = fitTextToPage();
      if (overflows) {
        scrollActiveMarkerRef.current();
      }
      syncBottomFade();
    });
    observer.observe(rootEl);

    return () => {
      observer.disconnect();
    };
  }, [fitTextToPage, syncBottomFade]);

  const handleViewportScroll = useCallback(() => {
    const viewportEl = viewportRef.current;
    syncBottomFade();
    if (!viewportEl) return;

    if (
      programmaticScrollTopRef.current !== null &&
      Math.abs(viewportEl.scrollTop - programmaticScrollTopRef.current) <= 2
    ) {
      programmaticScrollTopRef.current = null;
      return;
    }

    programmaticScrollTopRef.current = null;
    userScrolledRef.current = true;
    onPageScroll?.();
  }, [onPageScroll, syncBottomFade]);

  const handleScrollDownHintClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const viewportEl = viewportRef.current;
      if (!viewportEl) return;
      userScrolledRef.current = true;
      viewportEl.scrollBy({
        top: Math.max(120, Math.round(viewportEl.clientHeight * 0.65)),
        behavior: "smooth",
      });
    },
    []
  );

  return (
    <div
      ref={pageRootRef}
      data-book-page={pageNumber}
      data-page-mode="custom"
      className={`bookly-custom-text-layer relative flex h-full w-full flex-col overflow-hidden select-none ${
        isFocusMode
          ? "px-[7.5%] pt-[5.2%] pb-[6.2%]"
          : "px-[8.2%] pt-[6.5%] pb-[6.5%]"
      }`}
    >
      <div className="relative h-full w-full overflow-hidden">
        <div
          ref={viewportRef}
          onScroll={handleViewportScroll}
          className="bookly-page-scroll relative h-full w-full overflow-x-hidden overflow-y-hidden"
        >
          <div
            ref={contentRef}
            data-no-maximize
            className="w-full text-[#181512] select-text"
            style={{
              fontFamily: fontOption.cssFamily,
              fontStyle: fontOption.fontStyle,
              fontSynthesis: "weight style",
              lineHeight: 1.54,
            }}
          >
          {blocks.map((block, index) => {
            const isHeading = block.role === "heading";
            const isSubheading = block.role === "subheading";
            const isBoldTitle = isHeading || isSubheading;

            const marginTopEm =
              index === 0
                ? 0
                : isHeading
                  ? Math.max(0.85, block.gapBeforeRatio * 0.95)
                  : isSubheading
                    ? Math.max(0.65, block.gapBeforeRatio * 0.8)
                    : Math.max(0.38, Math.min(0.95, block.gapBeforeRatio * 0.62));

            const relativeEm = isHeading
              ? Math.min(1.24, Math.max(1.06, block.sizeRatio * 0.96))
              : isSubheading
                ? 0.98
                : 1;

            let highlightRange: { start: number; end: number } | null = null;
            if (
              pageHighlight &&
              index >= pageHighlight.startBlockIndex &&
              index <= pageHighlight.endBlockIndex
            ) {
              const hStart =
                index === pageHighlight.startBlockIndex
                  ? Math.max(
                      0,
                      Math.min(block.text.length, pageHighlight.startCharOffset)
                    )
                  : 0;
              const hEnd =
                index === pageHighlight.endBlockIndex
                  ? Math.max(
                      hStart,
                      Math.min(block.text.length, pageHighlight.endCharOffset)
                    )
                  : block.text.length;

              if (hEnd > hStart) {
                highlightRange = { start: hStart, end: hEnd };
              }
            }

            const blockNoteSpans: NoteBlockSpan[] = [];
            for (const note of pageNotes) {
              if (
                index < note.startBlockIndex ||
                index > note.endBlockIndex
              ) {
                continue;
              }
              const nStart =
                index === note.startBlockIndex
                  ? Math.max(
                      0,
                      Math.min(block.text.length, note.startCharOffset)
                    )
                  : 0;
              const nEnd =
                index === note.endBlockIndex
                  ? Math.max(
                      nStart,
                      Math.min(block.text.length, note.endCharOffset)
                    )
                  : block.text.length;

              if (nEnd > nStart) {
                blockNoteSpans.push({
                  noteId: note.id,
                  start: nStart,
                  end: nEnd,
                });
              }
            }

            return (
              <p
                key={block.id}
                data-block-index={index}
                className="m-0 break-words"
                style={{
                  fontFamily: fontOption.cssFamily,
                  fontWeight: isBoldTitle ? 700 : 400,
                  fontStyle:
                    fontOption.fontStyle === "italic" || block.isItalicBlock
                      ? "italic"
                      : "normal",
                  fontSynthesis: "weight style",
                  fontSize: `${relativeEm}em`,
                  lineHeight: isHeading ? 1.34 : 1.54,
                  textAlign: block.align,
                  textIndent:
                    !isBoldTitle &&
                    block.align === "left" &&
                    block.indentRatio > 0
                      ? "1.65em"
                      : undefined,
                  marginTop: `${marginTopEm}em`,
                  marginBottom: isHeading ? "0.25em" : 0,
                  letterSpacing: isHeading ? "0.01em" : "normal",
                }}
              >
                {renderRichBlockContent(
                  block,
                  isBoldTitle,
                  highlightRange,
                  pageHighlight?.color ?? null,
                  blockNoteSpans
                )}
              </p>
            );
          })}
          </div>
        </div>

        {showBottomFade && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 left-0 z-10 h-9 transition-opacity duration-150"
            style={{
              background: getPaperBottomFadeGradient(paperTheme),
            }}
          />
        )}
      </div>

      {showBottomFade && (
        <button
          type="button"
          data-page-scroll-hint
          data-no-maximize
          aria-label="Scroll down page"
          onClick={handleScrollDownHintClick}
          className={`absolute left-1/2 z-20 inline-flex h-6 w-6 -translate-x-1/2 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/60 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:scale-95 focus:ring-0 focus:outline-none ${
            isFocusMode ? "bottom-2.5" : "bottom-1.5"
          }`}
        >
          <ChevronDown className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
