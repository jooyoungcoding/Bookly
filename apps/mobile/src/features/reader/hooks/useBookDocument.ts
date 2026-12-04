import { useCallback, useEffect, useMemo, useState } from "react";
import type { BookRecord } from "../../library/services/libraryDb";
import { getOrCreateBookSession } from "../pdf/bookSessionCache";
import type { ExtractedPageData, TocItem } from "../types/reader.types";

export interface BookDocumentState {
  isLoading: boolean;
  errorMessage: string | null;
  totalPages: number;
  pageAspectRatio: number;
  toc: TocItem[];
  getExtractedPage: (pageNumber: number) => ExtractedPageData | null;
  getPageBitmap: (pageNumber: number) => string | null;
  syncViewportPreload: (centerPage: number) => void;
  boostPagePreload: (targetPage: number) => void;
}

export function useBookDocument(book: BookRecord): BookDocumentState {
  const session = useMemo(() => getOrCreateBookSession(book), [book]);
  const [, setTick] = useState(0);

  useEffect(() => {
    const unsubscribe = session.subscribe(() => {
      setTick((v) => v + 1);
    });
    setTick((v) => v + 1);
    return unsubscribe;
  }, [session]);

  const getExtractedPage = useCallback(
    (pageNumber: number) => session.getExtractedPage(pageNumber),
    [session]
  );

  const getPageBitmap = useCallback(
    (pageNumber: number) => session.getPageBitmap(pageNumber),
    [session]
  );

  const syncViewportPreload = useCallback(
    (centerPage: number) => {
      session.syncReaderViewport(centerPage);
    },
    [session]
  );

  const boostPagePreload = useCallback(
    (targetPage: number) => {
      session.boostTargetPage(targetPage);
    },
    [session]
  );

  return {
    isLoading: !session.isReady,
    errorMessage: session.errorMessage,
    totalPages: session.totalPages,
    pageAspectRatio: session.pageAspectRatio,
    toc: session.toc,
    getExtractedPage,
    getPageBitmap,
    syncViewportPreload,
    boostPagePreload,
  };
}
