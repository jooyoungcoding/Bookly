export type PaperTheme = "vintage" | "white";

export type ReaderFontId =
  | "instagram-sans"
  | "literata"
  | "literata-italic"
  | "lora"
  | "lora-italic"
  | "merriweather"
  | "merriweather-italic"
  | "source-serif-4"
  | "source-serif-4-italic";

export type FlipDirection = "next" | "prev";

export type HighlightColor = "#AFE1AF" | "#009fff";

export interface NormalizedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PageTextSegment {
  charStart: number;
  charEnd: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PageStyleSpan {
  charStart: number;
  charEnd: number;
  bold: boolean;
  italic: boolean;
}

export interface TocItem {
  id: string;
  title: string;
  page: number;
  level: number;
}

export type PageBlockRole = "heading" | "subheading" | "body";

export type PageBlockAlign = "left" | "center";

export interface PageTextBlock {
  id: string;
  text: string;
  role: PageBlockRole;
  align: PageBlockAlign;
  indentRatio: number;
  gapBeforeRatio: number;
  sizeRatio: number;
  isItalicBlock: boolean;
  segments: PageTextSegment[];
  styleSpans: PageStyleSpan[];
}

export interface ExtractedPageData {
  pageNumber: number;
  aspectRatio: number;
  hasStructuredText: boolean;
  isFullBleedImage: boolean;
  blocks: PageTextBlock[];
}

export interface BookHighlight {
  bookId: string;
  pageNumber: number;
  startBlockIndex: number;
  startCharOffset: number;
  endBlockIndex: number;
  endCharOffset: number;
  selectedText: string;
  color: HighlightColor;
  pdfRects: NormalizedRect[];
  updatedAt: number;
}

export const NOTE_HIGHLIGHT_COLOR = "#FFEA00";

export interface BookNote {
  id: string;
  bookId: string;
  pageNumber: number;
  startBlockIndex: number;
  startCharOffset: number;
  endBlockIndex: number;
  endCharOffset: number;
  selectedText: string;
  noteText: string;
  pdfRects: NormalizedRect[];
  createdAt: number;
}

export interface BookNoteWithBook extends BookNote {
  bookTitle: string;
  bookCoverData: string | null;
}

export interface SpreadPages {
  leftPage: number;
  rightPage: number | null;
  isSinglePage: boolean;
}

export interface FlipState {
  direction: FlipDirection;
  fromSpread: SpreadPages;
  toSpread: SpreadPages;
}
