import type { PaperTheme } from "../types/reader.types";

export const PAPER_THEME_COLORS: Record<PaperTheme, string> = {
  vintage: "#E0C9A6",
  white: "#FFFFFF",
};

const PAPER_THEME_STORAGE_KEY = "bookly.mobile.reader.paperTheme";

export function loadSavedPaperTheme(): PaperTheme {
  try {
    const raw = window.localStorage.getItem(PAPER_THEME_STORAGE_KEY);
    if (raw === "vintage" || raw === "white") {
      return raw;
    }
  } catch {
    // Ignore storage read error
  }
  return "vintage";
}

export function savePaperTheme(theme: PaperTheme): void {
  try {
    window.localStorage.setItem(PAPER_THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage write error
  }
}
