import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type Ref,
} from "react";
import { PAPER_THEME_COLORS } from "../appearance/paperThemes";
import type {
  BookHighlight,
  BookNote,
  ExtractedPageData,
  PaperTheme,
  ReaderFontId,
} from "../types/reader.types";
import { SinglePageSurface } from "./SinglePageSurface";

export interface SinglePageStageHandle {
  slidePrev: () => void;
  slideNext: () => void;
}

export interface SinglePageStageProps {
  ref?: Ref<SinglePageStageHandle>;
  pageNumber: number;
  totalPages: number;
  paperTheme: PaperTheme;
  fontId: ReaderFontId;
  fontSize: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  getExtractedPage: (pageNumber: number) => ExtractedPageData | null;
  getPageBitmap: (pageNumber: number) => string | null;
  highlight?: BookHighlight | null;
  notes?: BookNote[];
  focusNoteId?: string | null;
  onPageScroll?: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const DRAG_LOCK_DISTANCE_PX = 16;
const LONG_PRESS_CANCEL_MOVE_PX = 12;
const LONG_PRESS_SELECT_MS = 320;
const SWIPE_VELOCITY_THRESHOLD = 0.35; // px/ms
const SWIPE_VELOCITY_MIN_DISTANCE_PX = 28;
const SWIPE_DISTANCE_RATIO = 0.2;
const SWIPE_MAX_DISTANCE_THRESHOLD_PX = 96;
const BOUNDARY_RUBBER_BAND_FACTOR = 0.22;
const SLIDE_ANIMATION_MS = 260;
const SLIDE_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

const WORD_CHAR_RE = /[\p{L}\p{N}_'-]/u;

interface CaretPoint {
  node: Node;
  offset: number;
}

type DocumentWithCaret = Document & {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
  caretPositionFromPoint?: (
    x: number,
    y: number
  ) => { offsetNode: Node; offset: number } | null;
};

function getCaretPointInSelectableText(
  clientX: number,
  clientY: number,
  activePageNumber: number
): CaretPoint | null {
  const doc = document as DocumentWithCaret;
  let node: Node | null = null;
  let offset = 0;

  if (typeof doc.caretRangeFromPoint === "function") {
    const range = doc.caretRangeFromPoint(clientX, clientY);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  } else if (typeof doc.caretPositionFromPoint === "function") {
    const pos = doc.caretPositionFromPoint(clientX, clientY);
    if (pos) {
      node = pos.offsetNode;
      offset = pos.offset;
    }
  }

  if (!node) return null;

  const hostEl =
    node.nodeType === Node.ELEMENT_NODE
      ? (node as HTMLElement)
      : node.parentElement;
  if (!hostEl) return null;

  const selectableRoot = hostEl.closest<HTMLElement>(".bookly-selectable-text");
  const pageEl = hostEl.closest<HTMLElement>("[data-book-page]");
  if (!selectableRoot || !pageEl) return null;
  if (Number(pageEl.dataset.bookPage) !== activePageNumber) return null;

  return { node, offset };
}

function buildWordRangeFromCaret(caret: CaretPoint): Range | null {
  const range = document.createRange();

  if (caret.node.nodeType === Node.TEXT_NODE) {
    const text = caret.node.textContent ?? "";
    const len = text.length;
    if (len === 0) return null;

    let start = Math.max(0, Math.min(len, caret.offset));
    let end = start;

    // If caret landed right after a word char (e.g. end of word), nudge left
    if (start > 0 && (start === len || !WORD_CHAR_RE.test(text[start]))) {
      if (WORD_CHAR_RE.test(text[start - 1])) {
        start -= 1;
        end = start;
      }
    }

    while (start > 0 && WORD_CHAR_RE.test(text[start - 1])) {
      start -= 1;
    }
    while (end < len && WORD_CHAR_RE.test(text[end])) {
      end += 1;
    }

    if (end <= start) {
      start = Math.max(0, Math.min(len - 1, caret.offset));
      end = Math.min(len, start + 1);
    }

    range.setStart(caret.node, start);
    range.setEnd(caret.node, end);
    return range;
  }

  range.setStart(caret.node, caret.offset);
  range.setEnd(caret.node, caret.offset);
  return range;
}

function applySelectionRange(range: Range): void {
  const sel = window.getSelection();
  if (!sel) return;
  sel.removeAllRanges();
  sel.addRange(range);
}

interface PointerGestureState {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  lastX: number;
  lastTime: number;
  velocityX: number;
  mode: "pending" | "slide" | "scroll" | "select";
  hadSelection: boolean;
  captured: boolean;
  longPressTimer: number | null;
  anchorRange: Range | null;
}

export function SinglePageStage({
  ref,
  pageNumber,
  totalPages,
  paperTheme,
  fontId,
  fontSize,
  canGoPrev,
  canGoNext,
  getExtractedPage,
  getPageBitmap,
  highlight = null,
  notes = [],
  focusNoteId = null,
  onPageScroll,
  onPrev,
  onNext,
}: SinglePageStageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<PointerGestureState | null>(null);
  const isAnimatingRef = useRef(false);
  const animationCleanupRef = useRef<(() => void) | null>(null);
  const awaitingPageCommitRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const pageNumberRef = useRef(pageNumber);
  pageNumberRef.current = pageNumber;

  const resetTrackImmediate = useCallback(() => {
    const trackEl = trackRef.current;
    if (!trackEl) return;
    trackEl.style.transition = "none";
    trackEl.style.transform = "translate3d(0px, 0, 0)";
  }, []);

  const clearActiveAnimation = useCallback(() => {
    if (animationCleanupRef.current) {
      animationCleanupRef.current();
      animationCleanupRef.current = null;
    }
  }, []);

  const cancelLongPressTimer = (gesture: PointerGestureState | null) => {
    if (gesture && gesture.longPressTimer !== null) {
      window.clearTimeout(gesture.longPressTimer);
      gesture.longPressTimer = null;
    }
  };

  // Prevent vertical browser scroll while actively drag-selecting text on touch devices
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const handleTouchMove = (event: TouchEvent) => {
      if (gestureRef.current?.mode === "select") {
        event.preventDefault();
      }
    };

    stageEl.addEventListener("touchmove", handleTouchMove, { passive: false });
    return () => {
      stageEl.removeEventListener("touchmove", handleTouchMove);
    };
  }, []);

  // Reset track synchronously before paint when pageNumber commits after a slide animation
  useLayoutEffect(() => {
    if (awaitingPageCommitRef.current) {
      awaitingPageCommitRef.current = false;
      isAnimatingRef.current = false;
      resetTrackImmediate();
    }
  }, [pageNumber, resetTrackImmediate]);

  useEffect(() => {
    return () => {
      clearActiveAnimation();
      cancelLongPressTimer(gestureRef.current);
    };
  }, [clearActiveAnimation]);

  const animateTrackTo = useCallback(
    (targetX: number, commitDirection: "prev" | "next" | null) => {
      const trackEl = trackRef.current;
      if (!trackEl) {
        isAnimatingRef.current = false;
        if (commitDirection === "prev") onPrev();
        if (commitDirection === "next") onNext();
        return;
      }

      clearActiveAnimation();
      isAnimatingRef.current = true;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        trackEl.removeEventListener("transitionend", handleTransitionEnd);
        window.clearTimeout(fallbackTimer);
        animationCleanupRef.current = null;

        if (commitDirection === "next") {
          awaitingPageCommitRef.current = true;
          onNext();
        } else if (commitDirection === "prev") {
          awaitingPageCommitRef.current = true;
          onPrev();
        } else {
          isAnimatingRef.current = false;
          resetTrackImmediate();
        }
      };

      const handleTransitionEnd = (event: TransitionEvent) => {
        if (event.target !== trackEl || event.propertyName !== "transform") {
          return;
        }
        finish();
      };

      const fallbackTimer = window.setTimeout(finish, SLIDE_ANIMATION_MS + 40);
      trackEl.addEventListener("transitionend", handleTransitionEnd);

      animationCleanupRef.current = () => {
        finished = true;
        trackEl.removeEventListener("transitionend", handleTransitionEnd);
        window.clearTimeout(fallbackTimer);
      };

      trackEl.style.transition = `transform ${SLIDE_ANIMATION_MS}ms ${SLIDE_EASING}`;
      trackEl.style.transform = `translate3d(${targetX}px, 0, 0)`;
    },
    [clearActiveAnimation, onNext, onPrev, resetTrackImmediate]
  );

  const triggerProgrammaticSlide = useCallback(
    (direction: "prev" | "next") => {
      if (isAnimatingRef.current || gestureRef.current?.mode === "slide") {
        return;
      }
      if (direction === "prev" && !canGoPrev) return;
      if (direction === "next" && !canGoNext) return;

      const stageWidth =
        stageRef.current?.clientWidth || window.innerWidth || 1;
      const trackEl = trackRef.current;
      if (trackEl) {
        trackEl.style.transition = "none";
        trackEl.style.transform = "translate3d(0px, 0, 0)";
        void trackEl.offsetWidth;
      }

      const targetX = direction === "next" ? -stageWidth : stageWidth;
      animateTrackTo(targetX, direction);
    },
    [animateTrackTo, canGoNext, canGoPrev]
  );

  useImperativeHandle(
    ref,
    () => ({
      slidePrev: () => triggerProgrammaticSlide("prev"),
      slideNext: () => triggerProgrammaticSlide("next"),
    }),
    [triggerProgrammaticSlide]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isAnimatingRef.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const targetEl = event.target instanceof Element ? event.target : null;
    if (targetEl?.closest("button, [data-page-scroll-hint]")) {
      return;
    }

    // Allow native mouse drag text selection ("bôi đen") without hijacking into a page slide
    if (
      event.pointerType === "mouse" &&
      targetEl?.closest(".bookly-selectable-text, [data-block-index]")
    ) {
      return;
    }

    cancelLongPressTimer(gestureRef.current);

    const now = performance.now();
    const domSelectedText = window.getSelection()?.toString().trim() ?? "";
    const stageEl = event.currentTarget;
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const isInSelectableText = Boolean(
      targetEl?.closest(".bookly-selectable-text, [data-block-index]")
    );

    const gesture: PointerGestureState = {
      pointerId,
      startX,
      startY,
      startTime: now,
      lastX: startX,
      lastTime: now,
      velocityX: 0,
      mode: "pending",
      hadSelection: domSelectedText.length > 0,
      captured: false,
      longPressTimer: null,
      anchorRange: null,
    };

    // Kindle-style long-press-and-drag text selection on touch screens
    if (isInSelectableText && event.pointerType !== "mouse") {
      gesture.longPressTimer = window.setTimeout(() => {
        gesture.longPressTimer = null;
        if (gestureRef.current !== gesture || gesture.mode !== "pending") {
          return;
        }

        const caret = getCaretPointInSelectableText(
          startX,
          startY,
          pageNumberRef.current
        );
        if (!caret) return;

        const wordRange = buildWordRangeFromCaret(caret);
        if (!wordRange) return;

        gesture.mode = "select";
        gesture.anchorRange = wordRange.cloneRange();
        applySelectionRange(wordRange);

        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(12);
          } catch {
            // Ignore if vibration is unsupported
          }
        }

        try {
          stageEl.setPointerCapture(pointerId);
          gesture.captured = true;
        } catch {
          // Ignore if pointer capture is unavailable
        }
      }, LONG_PRESS_SELECT_MS);
    }

    gestureRef.current = gesture;
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    const movedDistance = Math.hypot(dx, dy);

    if (gesture.mode === "select") {
      const anchor = gesture.anchorRange;
      if (!anchor) return;

      const caret = getCaretPointInSelectableText(
        event.clientX,
        event.clientY,
        pageNumberRef.current
      );
      if (!caret) return;

      const focusRange = buildWordRangeFromCaret(caret);
      if (!focusRange) return;

      const combined = document.createRange();
      const cmpStart = anchor.compareBoundaryPoints(
        Range.START_TO_START,
        focusRange
      );
      if (cmpStart <= 0) {
        combined.setStart(anchor.startContainer, anchor.startOffset);
        combined.setEnd(focusRange.endContainer, focusRange.endOffset);
      } else {
        combined.setStart(focusRange.startContainer, focusRange.startOffset);
        combined.setEnd(anchor.endContainer, anchor.endOffset);
      }

      applySelectionRange(combined);
      return;
    }

    if (gesture.mode === "pending") {
      if (movedDistance > LONG_PRESS_CANCEL_MOVE_PX) {
        cancelLongPressTimer(gesture);
      }

      if (movedDistance < DRAG_LOCK_DISTANCE_PX) {
        return;
      }

      const domSelectedText = window.getSelection()?.toString().trim() ?? "";
      if (
        gesture.hadSelection ||
        domSelectedText.length > 0 ||
        Math.abs(dy) * 1.35 >= Math.abs(dx)
      ) {
        gesture.mode = "scroll";
        return;
      }

      gesture.mode = "slide";
      onPageScroll?.();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.captured = true;
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    if (gesture.mode !== "slide") return;

    const now = performance.now();
    const dt = now - gesture.lastTime;
    if (dt > 0) {
      const instantVelocity = (event.clientX - gesture.lastX) / dt;
      gesture.velocityX = gesture.velocityX * 0.4 + instantVelocity * 0.6;
      gesture.lastX = event.clientX;
      gesture.lastTime = now;
    }

    const stageWidth =
      stageRef.current?.clientWidth || window.innerWidth || 1;
    let offsetX = dx;
    if ((dx > 0 && !canGoPrev) || (dx < 0 && !canGoNext)) {
      offsetX = dx * BOUNDARY_RUBBER_BAND_FACTOR;
    } else {
      offsetX = Math.max(-stageWidth, Math.min(stageWidth, dx));
    }

    const trackEl = trackRef.current;
    if (trackEl) {
      trackEl.style.transition = "none";
      trackEl.style.transform = `translate3d(${offsetX}px, 0, 0)`;
    }
  };

  const finishPointerGesture = (
    event: React.PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    cancelLongPressTimer(gesture);
    gestureRef.current = null;

    if (gesture.captured) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture was already released
      }
    }

    if (gesture.mode === "select") {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 350);
      return;
    }

    if (gesture.mode !== "slide") {
      return;
    }

    const stageWidth =
      stageRef.current?.clientWidth || window.innerWidth || 1;
    const dx = event.clientX - gesture.startX;
    const distanceThreshold = Math.min(
      SWIPE_MAX_DISTANCE_THRESHOLD_PX,
      stageWidth * SWIPE_DISTANCE_RATIO
    );

    if (!cancelled) {
      const shouldGoNext =
        canGoNext &&
        (dx <= -distanceThreshold ||
          (gesture.velocityX <= -SWIPE_VELOCITY_THRESHOLD &&
            dx <= -SWIPE_VELOCITY_MIN_DISTANCE_PX));

      if (shouldGoNext) {
        animateTrackTo(-stageWidth, "next");
        return;
      }

      const shouldGoPrev =
        canGoPrev &&
        (dx >= distanceThreshold ||
          (gesture.velocityX >= SWIPE_VELOCITY_THRESHOLD &&
            dx >= SWIPE_VELOCITY_MIN_DISTANCE_PX));

      if (shouldGoPrev) {
        animateTrackTo(stageWidth, "prev");
        return;
      }
    }

    animateTrackTo(0, null);
  };

  const visiblePages: number[] = [];
  if (pageNumber > 1) {
    visiblePages.push(pageNumber - 1);
  }
  visiblePages.push(pageNumber);
  if (totalPages > 0 && pageNumber < totalPages) {
    visiblePages.push(pageNumber + 1);
  }

  return (
    <div
      ref={stageRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishPointerGesture(event, false)}
      onPointerCancel={(event) => finishPointerGesture(event, true)}
      onClickCapture={(event) => {
        if (suppressNextClickRef.current) {
          suppressNextClickRef.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onContextMenu={(event) => {
        const targetEl = event.target instanceof Element ? event.target : null;
        if (targetEl?.closest(".bookly-selectable-text")) {
          event.preventDefault();
        }
      }}
      className="relative min-h-0 w-full flex-1 overflow-hidden"
      style={{
        backgroundColor: PAPER_THEME_COLORS[paperTheme],
        touchAction: "pan-y",
      }}
    >
      <div
        ref={trackRef}
        className="relative h-full w-full will-change-transform"
        style={{ transform: "translate3d(0px, 0, 0)" }}
      >
        {visiblePages.map((p) => {
          const offsetPercent = (p - pageNumber) * 100;
          const isAdjacent = p !== pageNumber;
          return (
            <div
              key={p}
              aria-hidden={isAdjacent || undefined}
              className={`absolute inset-0 h-full w-full ${
                isAdjacent
                  ? "pointer-events-none shadow-[0_0_24px_rgba(0,0,0,0.12)]"
                  : ""
              }`}
              style={{
                transform: `translate3d(${offsetPercent}%, 0, 0)`,
              }}
            >
              <SinglePageSurface
                pageNumber={p}
                paperTheme={paperTheme}
                fontId={fontId}
                fontSize={fontSize}
                extractedPage={getExtractedPage(p)}
                bitmapUrl={getPageBitmap(p)}
                highlight={highlight}
                notes={notes}
                focusNoteId={p === pageNumber ? focusNoteId : null}
                onPageScroll={p === pageNumber ? onPageScroll : undefined}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
