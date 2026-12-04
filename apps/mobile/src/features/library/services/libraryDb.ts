import Database from "@tauri-apps/plugin-sql";

export type BookFormat = "pdf" | "epub";

export interface BookRecord {
  id: string;
  title: string;
  author: string | null;
  format: BookFormat;
  fileHash: string;
  storedPath: string;
  sourcePath: string | null;
  fileSize: number;
  coverData: string | null;
  totalPages: number | null;
  progress: number;
  currentPage: number;
  lastOpenedAt: number | null;
  createdAt: number;
}

interface BookRow {
  id: string;
  title: string;
  author: string | null;
  format: BookFormat;
  file_hash: string;
  stored_path: string;
  source_path: string | null;
  file_size: number;
  cover_data: string | null;
  total_pages: number | null;
  progress: number;
  current_page: number;
  last_opened_at: number | null;
  created_at: number;
}

export interface InsertBookInput {
  id: string;
  title: string;
  author: string | null;
  format: BookFormat;
  fileHash: string;
  storedPath: string;
  sourcePath: string | null;
  fileSize: number;
  coverData: string | null;
  totalPages: number | null;
  createdAt?: number;
}

const DB_CONNECTION_STRING = "sqlite:bookly.db";

const CREATE_BOOKS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS books (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    author TEXT,
    format TEXT NOT NULL CHECK (format IN ('pdf', 'epub')),
    file_hash TEXT NOT NULL UNIQUE,
    stored_path TEXT NOT NULL,
    source_path TEXT,
    file_size INTEGER NOT NULL DEFAULT 0,
    cover_data TEXT,
    total_pages INTEGER,
    progress REAL NOT NULL DEFAULT 0,
    current_page INTEGER NOT NULL DEFAULT 1,
    last_opened_at INTEGER,
    created_at INTEGER NOT NULL
  );
`;

let dbPromise: Promise<Database> | null = null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function isMissingTableError(err: unknown): boolean {
  const text = err instanceof Error ? err.message : String(err);
  return text.toLowerCase().includes("no such table");
}

async function getDb(): Promise<Database> {
  if (!dbPromise) {
    dbPromise = Database.load(DB_CONNECTION_STRING).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export async function withDbRetry<T>(
  operation: (db: Database) => Promise<T>,
  maxAttempts = 4
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const db = await getDb();
      return await operation(db);
    } catch (err) {
      lastError = err;

      if (isMissingTableError(err)) {
        try {
          const db = await getDb();
          await db.execute(CREATE_BOOKS_TABLE_SQL);
          return await operation(db);
        } catch (schemaErr) {
          lastError = schemaErr;
        }
      }

      dbPromise = null;
      if (attempt < maxAttempts) {
        await sleep(120 * attempt);
      }
    }
  }

  throw lastError;
}

function mapRowToBook(row: BookRow): BookRecord {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    format: row.format,
    fileHash: row.file_hash,
    storedPath: row.stored_path,
    sourcePath: row.source_path,
    fileSize: row.file_size,
    coverData: row.cover_data,
    totalPages: row.total_pages,
    progress: row.progress ?? 0,
    currentPage: row.current_page ?? 1,
    lastOpenedAt: row.last_opened_at ?? null,
    createdAt: row.created_at,
  };
}

export async function listBooksFromDb(): Promise<BookRecord[]> {
  return withDbRetry(async (db) => {
    const rows = await db.select<BookRow[]>(
      `SELECT
        id,
        title,
        author,
        format,
        file_hash,
        stored_path,
        source_path,
        file_size,
        cover_data,
        total_pages,
        progress,
        current_page,
        last_opened_at,
        created_at
      FROM books
      ORDER BY created_at DESC`
    );
    return rows.map(mapRowToBook);
  });
}

export async function getExistingFileHashes(
  hashes: string[]
): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  return withDbRetry(async (db) => {
    const placeholders = hashes.map((_, idx) => `$${idx + 1}`).join(", ");
    const rows = await db.select<Array<{ file_hash: string }>>(
      `SELECT file_hash FROM books WHERE file_hash IN (${placeholders})`,
      hashes
    );
    return new Set(rows.map((row) => row.file_hash));
  });
}

export async function insertBookIntoDb(
  input: InsertBookInput
): Promise<boolean> {
  const createdAt = input.createdAt ?? Date.now();
  return withDbRetry(async (db) => {
    const result = await db.execute(
      `INSERT OR IGNORE INTO books (
        id,
        title,
        author,
        format,
        file_hash,
        stored_path,
        source_path,
        file_size,
        cover_data,
        total_pages,
        progress,
        current_page,
        last_opened_at,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 0, 1, NULL, $11)`,
      [
        input.id,
        input.title,
        input.author,
        input.format,
        input.fileHash,
        input.storedPath,
        input.sourcePath,
        input.fileSize,
        input.coverData,
        input.totalPages,
        createdAt,
      ]
    );
    return (result.rowsAffected ?? 0) > 0;
  });
}

export function isBookInReadingProgress(book: BookRecord): boolean {
  return book.currentPage > 1 && book.progress > 0 && book.progress < 100;
}

export async function touchBookOpenedInDb(bookId: string): Promise<void> {
  await withDbRetry(async (db) => {
    await db.execute(
      `UPDATE books
       SET last_opened_at = $1
       WHERE id = $2 AND current_page > 1`,
      [Date.now(), bookId]
    );
  });
}

export async function updateBookReadingProgressInDb(
  bookId: string,
  currentPage: number,
  totalPages: number
): Promise<void> {
  if (totalPages <= 0) return;
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(currentPage)));

  if (safePage <= 1) {
    await clearBookReadingStatusInDb(bookId);
    return;
  }

  const progress =
    safePage >= totalPages
      ? 100
      : Math.max(1, Math.min(99, Math.round((safePage / totalPages) * 100)));

  await withDbRetry(async (db) => {
    await db.execute(
      `UPDATE books
       SET current_page = $1,
           total_pages = $2,
           progress = $3,
           last_opened_at = $4
       WHERE id = $5`,
      [safePage, totalPages, progress, Date.now(), bookId]
    );
  });
}

export async function clearBookReadingStatusInDb(
  bookId: string
): Promise<void> {
  await withDbRetry(async (db) => {
    await db.execute(
      `UPDATE books
       SET last_opened_at = NULL,
           progress = 0,
           current_page = 1
       WHERE id = $1`,
      [bookId]
    );
  });
}

export async function deleteBookFromDb(bookId: string): Promise<void> {
  await withDbRetry(async (db) => {
    await db.execute(`DELETE FROM books WHERE id = $1`, [bookId]);
    try {
      await db.execute(`DELETE FROM book_metadata_cache WHERE book_id = $1`, [
        bookId,
      ]);
    } catch {
      // Cache table may not exist yet
    }
    try {
      await db.execute(`DELETE FROM book_highlights WHERE book_id = $1`, [
        bookId,
      ]);
    } catch {
      // Highlights table may not exist yet
    }
    try {
      await db.execute(`DELETE FROM book_notes WHERE book_id = $1`, [bookId]);
    } catch {
      // Notes table may not exist yet
    }
  });
}

export async function updateBookMetadataInDb(
  bookId: string,
  updates: { title: string; author: string | null }
): Promise<void> {
  await withDbRetry(async (db) => {
    await db.execute(
      `UPDATE books
       SET title = $1,
           author = $2
       WHERE id = $3`,
      [updates.title, updates.author, bookId]
    );
  });
}

export interface CachedBookDetails {
  bookId: string;
  author: string | null;
  genre: string | null;
  description: string | null;
  fetchedAt: number;
}

const CREATE_METADATA_CACHE_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS book_metadata_cache (
    book_id TEXT PRIMARY KEY NOT NULL,
    author TEXT,
    genre TEXT,
    description TEXT,
    fetched_at INTEGER NOT NULL
  );
`;

export async function getCachedBookDetails(
  bookId: string
): Promise<CachedBookDetails | null> {
  return withDbRetry(async (db) => {
    await db.execute(CREATE_METADATA_CACHE_TABLE_SQL);
    const rows = await db.select<
      Array<{
        book_id: string;
        author: string | null;
        genre: string | null;
        description: string | null;
        fetched_at: number;
      }>
    >(
      `SELECT book_id, author, genre, description, fetched_at
       FROM book_metadata_cache
       WHERE book_id = $1`,
      [bookId]
    );
    if (rows.length === 0) return null;
    const row = rows[0];
    return {
      bookId: row.book_id,
      author: row.author,
      genre: row.genre,
      description: row.description,
      fetchedAt: row.fetched_at,
    };
  });
}

export async function saveCachedBookDetails(
  details: Omit<CachedBookDetails, "fetchedAt">
): Promise<void> {
  await withDbRetry(async (db) => {
    await db.execute(CREATE_METADATA_CACHE_TABLE_SQL);
    await db.execute(
      `INSERT INTO book_metadata_cache (book_id, author, genre, description, fetched_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT(book_id) DO UPDATE SET
         author = excluded.author,
         genre = excluded.genre,
         description = excluded.description,
         fetched_at = excluded.fetched_at`,
      [
        details.bookId,
        details.author,
        details.genre,
        details.description,
        Date.now(),
      ]
    );

    if (details.author) {
      await db.execute(
        `UPDATE books
         SET author = $1
         WHERE id = $2 AND (author IS NULL OR LENGTH(TRIM(author)) <= 3)`,
        [details.author, details.bookId]
      );
    }
  });
}
