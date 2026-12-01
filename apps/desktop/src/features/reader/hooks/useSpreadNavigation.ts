import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  FlipDirection,
  FlipState,
  SpreadPages,
  TocItem,
} from "../types/reader.types";

const FLIP_DURATION_MS = 560;

export function buildSpreadForPage(
  targetPage: number,
  totalPages: number
): SpreadPages {
  if (totalPages <= 0) {
    return { leftPage: 1, rightPage: null, isSinglePage: true };
  }

  const clamped = Math.max(1, Math.min(totalPages, Math.floor(targetPage)));

  if (clamped === 1) {
    return {
      leftPage: 1,
      rightPage: null,
      isSinglePage: true,
    };
  }

  const leftPage = clamped % 2 === 0 ? clamped : clamped - 1;
  const rightPage = leftPage + 1 <= totalPages ? leftPage + 1 : null;

  return {
    leftPage,
    rightPage,
    isSinglePage: rightPage === null,
  };
}

export interface SpreadNavigationState {
  currentSpread: SpreadPages;
  flipState: FlipState | null;
  canGoPrev: boolean;
  canGoNext: boolean;
  activeTocId: string | null;
  spreadLabel: string;
  goToNextSpread: () => void;
  goToPrevSpread: () => void;
  goToPage: (targetPage: number) => void;
}

export function useSpreadNavigation(
  totalPages: number,
  initialPage: number,
  toc: TocItem[]
): SpreadNavigationState {
  const [currentSpread, setCurrentSpread] = useState<SpreadPages>(() =>
    buildSpreadForPage(initialPage, Math.max(1, totalPages))
  );
  const [flipState, setFlipState] = useState<FlipState | null>(null);

  const flipTimerRef = useRef<number | null>(null);
  const initializedForTotalRef = useRef<number>(0);

  useEffect(() => {
    if (totalPages > 0 && initializedForTotalRef.current !== totalPages) {
      initializedForTotalRef.current = totalPages;
      setCurrentSpread(buildSpreadForPage(initialPage, totalPages));
      setFlipState(null);
    }
  }, [initialPage, totalPages]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
      }
    };
  }, []);

  const effectiveSpread = flipState ? flipState.toSpread : currentSpread;

  const canGoPrev = totalPages > 0 && effectiveSpread.leftPage > 1;
  const canGoNext =
    totalPages > 0 &&
    (effectiveSpread.rightPage ?? effectiveSpread.leftPage) < totalPages;

  const triggerSpreadTransition = useCallback(
    (nextSpread: SpreadPages, direction: FlipDirection) => {
      if (flipTimerRef.current !== null) {
        window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }

      const originSpread = flipState ? flipState.toSpread : currentSpread;
      if (
        originSpread.leftPage === nextSpread.leftPage &&
        originSpread.rightPage === nextSpread.rightPage
      ) {
        return;
      }

      setCurrentSpread(originSpread);
      setFlipState({
        direction,
        fromSpread: originSpread,
        toSpread: nextSpread,
      });

      flipTimerRef.current = window.setTimeout(() => {
        setCurrentSpread(nextSpread);
        setFlipState(null);
        flipTimerRef.current = null;
      }, FLIP_DURATION_MS);
    },
    [currentSpread, flipState]
  );

  const goToNextSpread = useCallback(() => {
    if (totalPages <= 0) return;
    const base = flipState ? flipState.toSpread : currentSpread;
    const nextPage = (base.rightPage ?? base.leftPage) + 1;
    if (nextPage > totalPages) return;
    const target = buildSpreadForPage(nextPage, totalPages);
    triggerSpreadTransition(target, "next");
  }, [currentSpread, flipState, totalPages, triggerSpreadTransition]);

  const goToPrevSpread = useCallback(() => {
    if (totalPages <= 0) return;
    const base = flipState ? flipState.toSpread : currentSpread;
    if (base.leftPage <= 1) return;
    const prevPage = base.leftPage - 1;
    const target = buildSpreadForPage(prevPage, totalPages);
    triggerSpreadTransition(target, "prev");
  }, [currentSpread, flipState, totalPages, triggerSpreadTransition]);

  const goToPage = useCallback(
    (targetPage: number) => {
      if (totalPages <= 0) return;
      const base = flipState ? flipState.toSpread : currentSpread;
      const target = buildSpreadForPage(targetPage, totalPages);
      if (
        target.leftPage === base.leftPage &&
        target.rightPage === base.rightPage
      ) {
        return;
      }
      const direction: FlipDirection =
        target.leftPage > base.leftPage ? "next" : "prev";
      triggerSpreadTransition(target, direction);
    },
    [currentSpread, flipState, totalPages, triggerSpreadTransition]
  );

  const activeTocId = useMemo(() => {
    if (toc.length === 0) return null;
    const maxVisiblePage =
      effectiveSpread.rightPage ?? effectiveSpread.leftPage;

    let bestItem: TocItem | null = null;
    for (const item of toc) {
      if (item.page <= maxVisiblePage) {
        if (!bestItem || item.page >= bestItem.page) {
          bestItem = item;
        }
      }
    }
    return bestItem?.id ?? null;
  }, [effectiveSpread.leftPage, effectiveSpread.rightPage, toc]);

  const spreadLabel = useMemo(() => {
    if (totalPages <= 0) return "";
    if (effectiveSpread.rightPage !== null) {
      return `${effectiveSpread.leftPage} – ${effectiveSpread.rightPage} / ${totalPages}`;
    }
    return `${effectiveSpread.leftPage} / ${totalPages}`;
  }, [effectiveSpread.leftPage, effectiveSpread.rightPage, totalPages]);

  return {
    currentSpread,
    flipState,
    canGoPrev,
    canGoNext,
    activeTocId,
    spreadLabel,
    goToNextSpread,
    goToPrevSpread,
    goToPage,
  };
}
