import { PAPER_THEME_COLORS } from "../appearance/paperThemes";
import { CustomFontPageRenderer } from "../fonts/CustomFontPageRenderer";
import type { ResolvedPageSelection } from "../highlights/highlightGeometry";
import { PdfCanvasPageRenderer } from "../pdf/PdfCanvasPageRenderer";
import type {
  BookHighlight,
  BookNote,
  ExtractedPageData,
  PaperTheme,
  ReaderFontId,
} from "../types/reader.types";

export interface BookPageSurfaceProps {
  pageNumber: number;
  paperTheme: PaperTheme;
  fontId: ReaderFontId;
  isFocusMode: boolean;
  extractedPage: ExtractedPageData | null;
  bitmapUrl: string | null;
  highlight?: BookHighlight | null;
  notes?: BookNote[];
  focusNoteId?: string | null;
  onSelectRange?: (selection: ResolvedPageSelection | null) => void;
  onPageScroll?: () => void;
}

export function BookPageSurface({
  pageNumber,
  paperTheme,
  fontId,
  isFocusMode,
  extractedPage,
  bitmapUrl,
  highlight = null,
  notes = [],
  focusNoteId = null,
  onSelectRange,
  onPageScroll,
}: BookPageSurfaceProps) {
  const isExtracting = extractedPage === null;

  const isCoverArtPage =
    pageNumber === 1 && Boolean(extractedPage?.isFullBleedImage ?? true);

  const hasTextBlocks =
    extractedPage !== null &&
    extractedPage.hasStructuredText &&
    extractedPage.blocks.length > 0;

  const surfaceBackground =
    isCoverArtPage && !hasTextBlocks && !isExtracting
      ? "#FFFFFF"
      : PAPER_THEME_COLORS[paperTheme];

  return (
    <div
      className="relative h-full w-full overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: surfaceBackground }}
    >
      {isExtracting ? (
        <div className="flex h-full w-full items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#000000]/15 border-t-[#000000]/55" />
        </div>
      ) : hasTextBlocks && extractedPage ? (
        <CustomFontPageRenderer
          blocks={extractedPage.blocks}
          pageNumber={pageNumber}
          paperTheme={paperTheme}
          fontId={fontId}
          isFocusMode={isFocusMode}
          highlight={highlight}
          notes={notes}
          focusNoteId={focusNoteId}
          onPageScroll={onPageScroll}
        />
      ) : (
        <PdfCanvasPageRenderer
          bitmapUrl={bitmapUrl}
          pageNumber={pageNumber}
          paperTheme={paperTheme}
          preserveCoverColors={isCoverArtPage}
          aspectRatio={extractedPage?.aspectRatio}
          blocks={extractedPage?.blocks}
          highlight={highlight}
          notes={notes}
          onSelectRange={onSelectRange}
        />
      )}

      {isFocusMode && (
        <span
          aria-label={`Page ${pageNumber}`}
          className="pointer-events-none absolute bottom-3 left-5 z-30 text-[12px] leading-none font-normal text-[#000000]/55 select-none"
        >
          {pageNumber}
        </span>
      )}
    </div>
  );
}
