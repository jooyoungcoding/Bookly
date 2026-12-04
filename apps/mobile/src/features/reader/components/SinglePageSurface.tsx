import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown } from "lucide-react";
import { PAPER_THEME_COLORS } from "../appearance/paperThemes";
import { getReaderFontOption } from "../fonts/readerFontCatalog";
import "../fonts/readerFonts.css";
import "../styles/readerPage.css";
import {
  NOTE_HIGHLIGHT_COLOR,
  type BookHighlight,
  type BookNote,
  type ExtractedPageData,
  type HighlightColor,
  type PageTextBlock,
  type PaperTheme,
  type ReaderFontId,
} from "../types/reader.types";

export interface SinglePageSurfaceProps {
  pageNumber: number;
  paperTheme: PaperTheme;
  fontId: ReaderFontId;
  fontSize: number;
  extractedPage: ExtractedPageData | null;
  bitmapUrl: string | null;
  highlight?: BookHighlight | null;
  notes?: BookNote[];
  focusNoteId?: string | null;
  onPageScroll?: () => void;
}

interface NoteBlockSpan {
  noteId: string;
  start: number;
  end: number;
}

function getPaperBottomFadeGradient(paperTheme: PaperTheme): string {
  return paperTheme === "white"
    ? "linear-gradient(to bottom, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.96) 90%)"
    : "linear-gradient(to bottom, rgba(224, 201, 166, 0) 0%, rgba(224, 201, 166, 0.96) 90%)";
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

export const SinglePageSurface = memo(function SinglePageSurface({
  pageNumber,
  paperTheme,
  fontId,
  fontSize,
  extractedPage,
  bitmapUrl,
  highlight = null,
  notes = [],
  focusNoteId = null,
  onPageScroll,
}: SinglePageSurfaceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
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

  const isExtracting = extractedPage === null;
  const isCoverArtPage =
    pageNumber === 1 && Boolean(extractedPage?.isFullBleedImage ?? true);
  const hasTextBlocks =
    extractedPage !== null &&
    extractedPage.hasStructuredText &&
    extractedPage.blocks.length > 0;

  const shouldBlendOntoVintage = paperTheme === "vintage" && !isCoverArtPage;

  const syncScrollOverflowState = useCallback(() => {
    const viewportEl = viewportRef.current;
    const contentEl = contentRef.current;
    if (!viewportEl || !contentEl) {
      setShowBottomFade(false);
      return;
    }

    const availableHeight = viewportEl.clientHeight;
    if (availableHeight <= 0) {
      setShowBottomFade(false);
      return;
    }

    const overflows = contentEl.scrollHeight > availableHeight + 2;
    viewportEl.style.overflowY = overflows ? "auto" : "hidden";
    viewportEl.dataset.pageScrollable = overflows ? "true" : "false";

    if (!overflows && viewportEl.scrollTop !== 0) {
      viewportEl.scrollTop = 0;
    }

    const hasMoreBelow =
      overflows &&
      viewportEl.scrollTop + availableHeight < viewportEl.scrollHeight - 3;
    setShowBottomFade((prev) => (prev === hasMoreBelow ? prev : hasMoreBelow));
  }, []);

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

    const viewportRect = viewportEl.getBoundingClientRect();
    const currentTop = viewportEl.scrollTop;
    let spanTop = Number.POSITIVE_INFINITY;
    let spanBottom = 0;

    for (const markEl of markEls) {
      const rect = markEl.getBoundingClientRect();
      const top = rect.top - viewportRect.top + currentTop;
      const bottom = rect.bottom - viewportRect.top + currentTop;
      spanTop = Math.min(spanTop, top);
      spanBottom = Math.max(spanBottom, bottom);
    }

    const viewH = viewportEl.clientHeight;
    const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewH);
    if (viewH <= 0 || maxScrollTop <= 0) return;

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
    syncScrollOverflowState();
  }, [
    extractedPage,
    pageNumber,
    fontId,
    fontSize,
    fontReadyTick,
    syncScrollOverflowState,
  ]);

  useLayoutEffect(() => {
    if (prevFocusNoteIdRef.current !== focusNoteId) {
      prevFocusNoteIdRef.current = focusNoteId;
      if (focusNoteId) {
        userScrolledRef.current = false;
      }
    }

    scrollActiveMarkerIntoView();
    syncScrollOverflowState();
  }, [
    extractedPage,
    pageNumber,
    fontId,
    fontSize,
    fontReadyTick,
    focusNoteId,
    pageHighlight,
    pageNotes,
    scrollActiveMarkerIntoView,
    syncScrollOverflowState,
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

  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;

    const observer = new ResizeObserver(() => {
      syncScrollOverflowState();
      scrollActiveMarkerIntoView();
      syncScrollOverflowState();
    });
    observer.observe(rootEl);
    return () => observer.disconnect();
  }, [scrollActiveMarkerIntoView, syncScrollOverflowState]);

  const handleViewportScroll = useCallback(() => {
    const viewportEl = viewportRef.current;
    if (viewportEl) {
      if (
        programmaticScrollTopRef.current !== null &&
        Math.abs(viewportEl.scrollTop - programmaticScrollTopRef.current) <= 2
      ) {
        programmaticScrollTopRef.current = null;
      } else {
        userScrolledRef.current = true;
      }
    }
    syncScrollOverflowState();
    onPageScroll?.();
  }, [onPageScroll, syncScrollOverflowState]);

  const handleScrollDownHintClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const viewportEl = viewportRef.current;
      if (!viewportEl) return;
      viewportEl.scrollBy({
        top: Math.max(120, Math.round(viewportEl.clientHeight * 0.65)),
        behavior: "smooth",
      });
    },
    []
  );

  return (
    <div
      ref={rootRef}
      data-book-page={pageNumber}
      className="relative h-full w-full overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: PAPER_THEME_COLORS[paperTheme] }}
    >
      {isExtracting ? (
        <div className="flex h-full w-full items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#000000]/15 border-t-[#000000]/55" />
        </div>
      ) : hasTextBlocks && extractedPage ? (
        <div className="bookly-custom-text-layer relative mx-auto flex h-full w-full max-w-[760px] flex-col overflow-hidden pt-6 pr-[calc(env(safe-area-inset-right,0px)+1.5rem)] pb-6 pl-[calc(env(safe-area-inset-left,0px)+1.5rem)]">
          <div className="relative h-full w-full overflow-hidden">
            <div
              ref={viewportRef}
              onScroll={handleViewportScroll}
              className="bookly-page-scroll relative h-full w-full overflow-x-hidden overflow-y-hidden overscroll-y-contain"
            >
              <div
                ref={contentRef}
                className="bookly-selectable-text w-full cursor-text text-[#181512] select-text"
                style={{
                  fontFamily: fontOption.cssFamily,
                  fontStyle: fontOption.fontStyle,
                  fontSynthesis: "weight style",
                  fontSize: `${fontSize}px`,
                  lineHeight: 1.58,
                }}
              >
                {extractedPage.blocks.map((block, index) => {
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
                          : Math.max(
                              0.4,
                              Math.min(0.95, block.gapBeforeRatio * 0.62)
                            );

                  const relativeEm = isHeading
                    ? Math.min(1.24, Math.max(1.06, block.sizeRatio * 0.96))
                    : isSubheading
                      ? 1.0
                      : 1;

                  let highlightRange: { start: number; end: number } | null =
                    null;
                  if (
                    pageHighlight &&
                    index >= pageHighlight.startBlockIndex &&
                    index <= pageHighlight.endBlockIndex
                  ) {
                    const start =
                      index === pageHighlight.startBlockIndex
                        ? pageHighlight.startCharOffset
                        : 0;
                    const end =
                      index === pageHighlight.endBlockIndex
                        ? pageHighlight.endCharOffset
                        : block.text.length;
                    if (end > start) {
                      highlightRange = { start, end };
                    }
                  }

                  const blockNoteRanges: NoteBlockSpan[] = [];
                  for (const note of pageNotes) {
                    if (
                      index >= note.startBlockIndex &&
                      index <= note.endBlockIndex
                    ) {
                      const start =
                        index === note.startBlockIndex
                          ? note.startCharOffset
                          : 0;
                      const end =
                        index === note.endBlockIndex
                          ? note.endCharOffset
                          : block.text.length;
                      if (end > start) {
                        blockNoteRanges.push({
                          noteId: note.id,
                          start,
                          end,
                        });
                      }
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
                          fontOption.fontStyle === "italic" ||
                          block.isItalicBlock
                            ? "italic"
                            : "normal",
                        fontSynthesis: "weight style",
                        fontSize: `${relativeEm}em`,
                        lineHeight: isHeading ? 1.35 : 1.58,
                        textAlign: block.align,
                        textIndent:
                          !isBoldTitle &&
                          block.align === "left" &&
                          block.indentRatio > 0
                            ? "1.55em"
                            : undefined,
                        marginTop: `${marginTopEm}em`,
                        marginBottom: isHeading ? "0.28em" : 0,
                        letterSpacing: isHeading ? "0.01em" : "normal",
                      }}
                    >
                      {renderRichBlockContent(
                        block,
                        isBoldTitle,
                        highlightRange,
                        pageHighlight?.color ?? null,
                        blockNoteRanges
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
              aria-label="Scroll down page"
              onClick={handleScrollDownHintClick}
              className="absolute bottom-1 left-1/2 z-20 inline-flex h-6 w-6 -translate-x-1/2 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#000000]/60 shadow-none ring-0 outline-none transition-colors duration-150 hover:text-[#f56565] active:scale-95 focus:ring-0 focus:outline-none"
            >
              <ChevronDown
                className="h-4 w-4"
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center overflow-hidden px-4 py-3">
          {!bitmapUrl ? (
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#000000]/15 border-t-[#000000]/55" />
          ) : (
            <img
              src={bitmapUrl}
              alt={`Page ${pageNumber}`}
              draggable={false}
              className="pointer-events-none block h-full w-full object-contain select-none"
              style={{
                mixBlendMode: shouldBlendOntoVintage ? "multiply" : "normal",
              }}
            />
          )}
        </div>
      )}
    </div>
  );
});
