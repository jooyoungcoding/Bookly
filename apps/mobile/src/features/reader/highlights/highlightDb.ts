import { withDbRetry } from "../../library/services/libraryDb";
import type {
  BookHighlight,
  HighlightColor,
  NormalizedRect,
} from "../types/reader.types";

const CREATE_BOOK_HIGHLIGHTS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS book_highlights (
    book_id TEXT PRIMARY KEY NOT NULL,
    page_number INTEGER NOT NULL,
    start_block_index INTEGER NOT NULL,
    start_char_offset INTEGER NOT NULL,
    end_block_index INTEGER NOT NULL,
    end_char_offset INTEGER NOT NULL,
    selected_text TEXT NOT NULL,
    color TEXT NOT NULL,
    pdf_rects_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
`;

interface BookHighlightRow {
  book_id: string;
  page_number: number;
  start_block_index: number;
  start_char_offset: number;
  end_block_index: number;
  end_char_offset: number;
  selected_text: string;
  color: string;
  pdf_rects_json: string;
  updated_at: number;
}

function normalizeHighlightColor(raw: string): HighlightColor {
  return raw === "#009fff" ? "#009fff" : "#AFE1AF";
}

function parsePdfRects(json: string): NormalizedRect[] {
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is NormalizedRect =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as NormalizedRect).left === "number" &&
        typeof (item as NormalizedRect).top === "number" &&
        typeof (item as NormalizedRect).width === "number" &&
        typeof (item as NormalizedRect).height === "number"
    );
  } catch {
    return [];
  }
}

export async function getBookHighlightFromDb(
  bookId: string
): Promise<BookHighlight | null> {
  return withDbRetry(async (db) => {
    await db.execute(CREATE_BOOK_HIGHLIGHTS_TABLE_SQL);
    const rows = await db.select<BookHighlightRow[]>(
      `SELECT
        book_id,
        page_number,
        start_block_index,
        start_char_offset,
        end_block_index,
        end_char_offset,
        selected_text,
        color,
        pdf_rects_json,
        updated_at
       FROM book_highlights
       WHERE book_id = $1`,
      [bookId]
    );

    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      bookId: row.book_id,
      pageNumber: row.page_number,
      startBlockIndex: row.start_block_index,
      startCharOffset: row.start_char_offset,
      endBlockIndex: row.end_block_index,
      endCharOffset: row.end_char_offset,
      selectedText: row.selected_text,
      color: normalizeHighlightColor(row.color),
      pdfRects: parsePdfRects(row.pdf_rects_json),
      updatedAt: row.updated_at,
    };
  });
}

export async function saveBookHighlightToDb(
  highlight: Omit<BookHighlight, "updatedAt">
): Promise<BookHighlight> {
  const updatedAt = Date.now();
  const rectsJson = JSON.stringify(highlight.pdfRects);

  await withDbRetry(async (db) => {
    await db.execute(CREATE_BOOK_HIGHLIGHTS_TABLE_SQL);
    await db.execute(
      `INSERT INTO book_highlights (
        book_id,
        page_number,
        start_block_index,
        start_char_offset,
        end_block_index,
        end_char_offset,
        selected_text,
        color,
        pdf_rects_json,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT(book_id) DO UPDATE SET
        page_number = excluded.page_number,
        start_block_index = excluded.start_block_index,
        start_char_offset = excluded.start_char_offset,
        end_block_index = excluded.end_block_index,
        end_char_offset = excluded.end_char_offset,
        selected_text = excluded.selected_text,
        color = excluded.color,
        pdf_rects_json = excluded.pdf_rects_json,
        updated_at = excluded.updated_at`,
      [
        highlight.bookId,
        highlight.pageNumber,
        highlight.startBlockIndex,
        highlight.startCharOffset,
        highlight.endBlockIndex,
        highlight.endCharOffset,
        highlight.selectedText,
        highlight.color,
        rectsJson,
        updatedAt,
      ]
    );
  });

  return {
    ...highlight,
    updatedAt,
  };
}

export async function deleteBookHighlightFromDb(bookId: string): Promise<void> {
  await withDbRetry(async (db) => {
    try {
      await db.execute(`DELETE FROM book_highlights WHERE book_id = $1`, [
        bookId,
      ]);
    } catch {
      // Table may not exist yet
    }
  });
}
