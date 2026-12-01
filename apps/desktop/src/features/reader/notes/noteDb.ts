import { withDbRetry } from "../../library/services/libraryDb";
import type {
  BookNote,
  BookNoteWithBook,
  NormalizedRect,
} from "../types/reader.types";

const CREATE_BOOK_NOTES_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS book_notes (
    id TEXT PRIMARY KEY NOT NULL,
    book_id TEXT NOT NULL,
    page_number INTEGER NOT NULL,
    start_block_index INTEGER NOT NULL,
    start_char_offset INTEGER NOT NULL,
    end_block_index INTEGER NOT NULL,
    end_char_offset INTEGER NOT NULL,
    selected_text TEXT NOT NULL,
    note_text TEXT NOT NULL,
    pdf_rects_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )
`;

const CREATE_BOOK_NOTES_BOOK_IDX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_book_notes_book_id ON book_notes(book_id)
`;

const CREATE_BOOK_NOTES_CREATED_IDX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_book_notes_created_at ON book_notes(created_at DESC)
`;

let notesTableReady = false;

async function ensureBookNotesSchema(
  db: Parameters<Parameters<typeof withDbRetry>[0]>[0]
): Promise<void> {
  if (notesTableReady) return;
  await db.execute(CREATE_BOOK_NOTES_TABLE_SQL);
  await db.execute(CREATE_BOOK_NOTES_BOOK_IDX_SQL);
  await db.execute(CREATE_BOOK_NOTES_CREATED_IDX_SQL);
  notesTableReady = true;
}

interface BookNoteRow {
  id: string;
  book_id: string;
  page_number: number;
  start_block_index: number;
  start_char_offset: number;
  end_block_index: number;
  end_char_offset: number;
  selected_text: string;
  note_text: string;
  pdf_rects_json: string;
  created_at: number;
}

interface JoinedBookNoteRow extends BookNoteRow {
  book_title: string;
  book_cover_data: string | null;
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

function mapRowToNote(row: BookNoteRow): BookNote {
  return {
    id: row.id,
    bookId: row.book_id,
    pageNumber: row.page_number,
    startBlockIndex: row.start_block_index,
    startCharOffset: row.start_char_offset,
    endBlockIndex: row.end_block_index,
    endCharOffset: row.end_char_offset,
    selectedText: row.selected_text,
    noteText: row.note_text,
    pdfRects: parsePdfRects(row.pdf_rects_json),
    createdAt: row.created_at,
  };
}

export function generateNoteId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function listBookNotesFromDb(bookId: string): Promise<BookNote[]> {
  return withDbRetry(async (db) => {
    await ensureBookNotesSchema(db);
    const rows = await db.select<BookNoteRow[]>(
      `SELECT
        id,
        book_id,
        page_number,
        start_block_index,
        start_char_offset,
        end_block_index,
        end_char_offset,
        selected_text,
        note_text,
        pdf_rects_json,
        created_at
       FROM book_notes
       WHERE book_id = $1
       ORDER BY created_at ASC`,
      [bookId]
    );
    return rows.map(mapRowToNote);
  });
}

export async function listAllNotesWithBooksFromDb(): Promise<
  BookNoteWithBook[]
> {
  return withDbRetry(async (db) => {
    await ensureBookNotesSchema(db);
    const rows = await db.select<JoinedBookNoteRow[]>(
      `SELECT
        n.id,
        n.book_id,
        n.page_number,
        n.start_block_index,
        n.start_char_offset,
        n.end_block_index,
        n.end_char_offset,
        n.selected_text,
        n.note_text,
        n.pdf_rects_json,
        n.created_at,
        b.title AS book_title,
        b.cover_data AS book_cover_data
       FROM book_notes n
       INNER JOIN books b ON b.id = n.book_id
       ORDER BY n.created_at DESC`
    );

    return rows.map((row) => ({
      ...mapRowToNote(row),
      bookTitle: row.book_title,
      bookCoverData: row.book_cover_data,
    }));
  });
}

export async function insertBookNoteToDb(note: BookNote): Promise<BookNote> {
  const rectsJson = JSON.stringify(note.pdfRects);

  await withDbRetry(async (db) => {
    await ensureBookNotesSchema(db);
    await db.execute(
      `INSERT INTO book_notes (
        id,
        book_id,
        page_number,
        start_block_index,
        start_char_offset,
        end_block_index,
        end_char_offset,
        selected_text,
        note_text,
        pdf_rects_json,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        note.id,
        note.bookId,
        note.pageNumber,
        note.startBlockIndex,
        note.startCharOffset,
        note.endBlockIndex,
        note.endCharOffset,
        note.selectedText,
        note.noteText,
        rectsJson,
        note.createdAt,
      ]
    );
  });

  return note;
}

export async function deleteBookNoteFromDb(noteId: string): Promise<void> {
  await withDbRetry(async (db) => {
    try {
      await db.execute(`DELETE FROM book_notes WHERE id = $1`, [noteId]);
    } catch {
      // Ignore if table not created yet
    }
  });
}
