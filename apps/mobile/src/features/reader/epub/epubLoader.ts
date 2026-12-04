import { invoke } from "@tauri-apps/api/core";
import { normalizeBookBytes } from "../pdf/pdfLoader";
import type {
  ExtractedPageData,
  PageTextBlock,
  TocItem,
} from "../types/reader.types";

export interface LoadedEpubBook {
  totalPages: number;
  pageAspectRatio: number;
  toc: TocItem[];
  pages: ExtractedPageData[];
  coverDataUrl: string | null;
}

const HEADING_TAGS = new Set(["H1", "H2", "H3"]);
const SUBHEADING_TAGS = new Set(["H4", "H5", "H6"]);

function chunkBlocksIntoPages(
  blocks: PageTextBlock[],
  startPageNumber: number
): ExtractedPageData[] {
  if (blocks.length === 0) return [];
  const MAX_CHARS_PER_PAGE = 1450;
  const pages: ExtractedPageData[] = [];
  let currentBlocks: PageTextBlock[] = [];
  let currentChars = 0;

  for (const block of blocks) {
    const cost =
      block.text.length + (block.role === "heading" ? 160 : 55);
    if (
      currentBlocks.length > 0 &&
      currentChars + cost > MAX_CHARS_PER_PAGE
    ) {
      const pageNum = startPageNumber + pages.length;
      pages.push({
        pageNumber: pageNum,
        aspectRatio: 0.68,
        hasStructuredText: true,
        isFullBleedImage: false,
        blocks: currentBlocks,
      });
      currentBlocks = [];
      currentChars = 0;
    }

    currentBlocks.push({
      ...block,
      id: `epub-p${startPageNumber + pages.length}-b${currentBlocks.length}`,
    });
    currentChars += cost;
  }

  if (currentBlocks.length > 0) {
    const pageNum = startPageNumber + pages.length;
    pages.push({
      pageNumber: pageNum,
      aspectRatio: 0.68,
      hasStructuredText: true,
      isFullBleedImage: false,
      blocks: currentBlocks,
    });
  }

  return pages;
}

export async function loadEpubBookFromStoredPath(
  storedPath: string,
  fallbackCover: string | null
): Promise<LoadedEpubBook> {
  const raw = await invoke<unknown>("read_book_bytes", { storedPath });
  const buffer = normalizeBookBytes(raw);
  const { default: ePub } = await import("epubjs");
  const book = ePub(buffer.slice(0));

  try {
    await book.ready;
    const navigation = await book.loaded.navigation;

    const pages: ExtractedPageData[] = [];
    const hrefToPage = new Map<string, number>();

    if (fallbackCover) {
      pages.push({
        pageNumber: 1,
        aspectRatio: 0.68,
        hasStructuredText: false,
        isFullBleedImage: true,
        blocks: [],
      });
    }

    const spineItems =
      (
        book.spine as unknown as {
          spineItems?: Array<{
            href: string;
            load: (fn: unknown) => Promise<HTMLElement | Document>;
            unload: () => void;
          }>;
        }
      ).spineItems ?? [];

    for (let s = 0; s < spineItems.length; s += 1) {
      const item = spineItems[s];
      const cleanHref = (item.href ?? "").split("#")[0];
      const sectionStartPage = pages.length + 1;
      if (cleanHref && !hrefToPage.has(cleanHref)) {
        hrefToPage.set(cleanHref, sectionStartPage);
      }

      try {
        const doc = await item.load(book.load.bind(book));
        const root =
          doc && "body" in doc && doc.body ? doc.body : (doc as HTMLElement);
        const nodes = root?.querySelectorAll?.(
          "h1, h2, h3, h4, h5, h6, p, blockquote, li"
        );

        const sectionBlocks: PageTextBlock[] = [];
        if (nodes && nodes.length > 0) {
          nodes.forEach((el, idx) => {
            const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
            if (!text) return;
            const tag = el.tagName.toUpperCase();
            const role = HEADING_TAGS.has(tag)
              ? "heading"
              : SUBHEADING_TAGS.has(tag)
                ? "subheading"
                : "body";
            sectionBlocks.push({
              id: `sec-${s}-${idx}`,
              text,
              role,
              align: role === "heading" ? "center" : "left",
              indentRatio: role === "body" && idx > 0 ? 0.05 : 0,
              gapBeforeRatio: role === "heading" ? 1 : 0.45,
              sizeRatio: role === "heading" ? 1.2 : 1,
              isItalicBlock: tag === "BLOCKQUOTE",
              segments: [],
              styleSpans: [],
            });
          });
        }

        const chunked = chunkBlocksIntoPages(sectionBlocks, sectionStartPage);
        pages.push(...chunked);
        item.unload?.();
      } catch {
        // Skip unreadable EPUB spine item
      }
    }

    if (pages.length === 0) {
      pages.push({
        pageNumber: 1,
        aspectRatio: 0.68,
        hasStructuredText: true,
        isFullBleedImage: false,
        blocks: [
          {
            id: "empty-epub",
            text: "No readable text found in this book.",
            role: "body",
            align: "center",
            indentRatio: 0,
            gapBeforeRatio: 0,
            sizeRatio: 1,
            isItalicBlock: false,
            segments: [],
            styleSpans: [],
          },
        ],
      });
    }

    const toc: TocItem[] = [];
    interface RawEpubNavItem {
      label?: string;
      href?: string;
      subitems?: RawEpubNavItem[];
    }
    const walkNav = (items: RawEpubNavItem[], level: number) => {
      for (const nav of items) {
        const label = (nav.label ?? "").replace(/\s+/g, " ").trim();
        const baseHref = (nav.href ?? "").split("#")[0];
        const matchedPage =
          hrefToPage.get(baseHref) ??
          [...hrefToPage.entries()].find(([k]) => k.endsWith(baseHref))?.[1] ??
          1;
        if (label) {
          toc.push({
            id: `epub-toc-${toc.length}`,
            title: label,
            page: Math.max(1, Math.min(pages.length, matchedPage)),
            level: Math.min(level, 3),
          });
        }
        if (Array.isArray(nav.subitems) && nav.subitems.length > 0) {
          walkNav(nav.subitems, level + 1);
        }
      }
    };

    if (Array.isArray(navigation?.toc)) {
      walkNav(navigation.toc as RawEpubNavItem[], 0);
    }

    return {
      totalPages: pages.length,
      pageAspectRatio: 0.68,
      toc,
      pages,
      coverDataUrl: fallbackCover,
    };
  } finally {
    book.destroy();
  }
}
