import type { ReaderFontId } from "../types/reader.types";

export interface ReaderFontOption {
  id: ReaderFontId;
  label: string;
  cssFamily: string;
  fontStyle: "normal" | "italic";
}

export const READER_FONT_OPTIONS: ReaderFontOption[] = [
  {
    id: "instagram-sans",
    label: "Instagram Sans",
    cssFamily: '"Bookly-InstagramSans", sans-serif',
    fontStyle: "normal",
  },
  {
    id: "literata",
    label: "Literata",
    cssFamily: '"Bookly-Literata", Georgia, serif',
    fontStyle: "normal",
  },
  {
    id: "literata-italic",
    label: "Literata Italic",
    cssFamily: '"Bookly-Literata", Georgia, serif',
    fontStyle: "italic",
  },
  {
    id: "lora",
    label: "Lora",
    cssFamily: '"Bookly-Lora", Georgia, serif',
    fontStyle: "normal",
  },
  {
    id: "lora-italic",
    label: "Lora Italic",
    cssFamily: '"Bookly-Lora", Georgia, serif',
    fontStyle: "italic",
  },
  {
    id: "merriweather",
    label: "Merriweather",
    cssFamily: '"Bookly-Merriweather", Georgia, serif',
    fontStyle: "normal",
  },
  {
    id: "merriweather-italic",
    label: "Merriweather Italic",
    cssFamily: '"Bookly-Merriweather", Georgia, serif',
    fontStyle: "italic",
  },
  {
    id: "source-serif-4",
    label: "Source Serif 4",
    cssFamily: '"Bookly-SourceSerif4", Georgia, serif',
    fontStyle: "normal",
  },
  {
    id: "source-serif-4-italic",
    label: "Source Serif 4 Italic",
    cssFamily: '"Bookly-SourceSerif4", Georgia, serif',
    fontStyle: "italic",
  },
];

export const DEFAULT_READER_FONT_ID: ReaderFontId = "instagram-sans";

export const READER_FONT_SIZES = [14, 16, 18, 20, 22, 24] as const;
export const DEFAULT_READER_FONT_SIZE = 16;

const FONT_STORAGE_KEY = "bookly.mobile.reader.fontId";
const FONT_SIZE_STORAGE_KEY = "bookly.mobile.reader.fontSize";

export function getReaderFontOption(fontId: ReaderFontId): ReaderFontOption {
  return (
    READER_FONT_OPTIONS.find((item) => item.id === fontId) ??
    READER_FONT_OPTIONS[0]
  );
}

export function loadSavedReaderFontId(): ReaderFontId {
  try {
    const raw = window.localStorage.getItem(FONT_STORAGE_KEY);
    if (raw && READER_FONT_OPTIONS.some((opt) => opt.id === raw)) {
      return raw as ReaderFontId;
    }
  } catch {
    // Ignore storage read error
  }
  return DEFAULT_READER_FONT_ID;
}

export function saveReaderFontId(fontId: ReaderFontId): void {
  try {
    window.localStorage.setItem(FONT_STORAGE_KEY, fontId);
  } catch {
    // Ignore storage write error
  }
}

export function loadSavedReaderFontSize(): number {
  try {
    const raw = Number(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 12 && raw <= 32) {
      return raw;
    }
  } catch {
    // Ignore storage read error
  }
  return DEFAULT_READER_FONT_SIZE;
}

export function saveReaderFontSize(sizePx: number): void {
  try {
    window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, String(sizePx));
  } catch {
    // Ignore storage write error
  }
}
