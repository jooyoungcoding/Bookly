import { invoke } from "@tauri-apps/api/core";
import type { BookFormat } from "../../library/services/libraryDb";

export interface OpenLibraryBookInfo {
  author: string | null;
  genre: string | null;
  description: string | null;
}

interface OpenLibrarySearchDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  subject?: string[];
  first_sentence?: string | string[] | { value?: string };
  edition_count?: number;
}

interface OpenLibrarySearchResponse {
  docs?: OpenLibrarySearchDoc[];
}

interface OpenLibraryWorkResponse {
  description?: string | { type?: string; value?: string };
  subjects?: string[];
  excerpts?: Array<{
    excerpt?: string | { value?: string };
  }>;
}

interface OpenLibraryEditionsResponse {
  entries?: Array<{
    description?: string | { type?: string; value?: string };
    notes?: string | { type?: string; value?: string };
    subjects?: string[];
  }>;
}

interface ItunesSearchResponse {
  results?: Array<{
    trackName?: string;
    artistName?: string;
    genres?: string[];
    description?: string;
  }>;
}

interface GoogleBooksResponse {
  items?: Array<{
    volumeInfo?: {
      title?: string;
      authors?: string[];
      categories?: string[];
      description?: string;
    };
  }>;
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{
      title?: string;
      snippet?: string;
    }>;
  };
}

interface WikiSummaryResponse {
  type?: string;
  title?: string;
  extract?: string;
}

const IGNORED_SUBJECT_PATTERNS = [
  "accessible book",
  "protected daisy",
  "in library",
  "lending library",
  "internet archive",
  "overdrive",
  "large type",
  "open library",
  "open syllabus",
  "nyt:",
  "collectionid:",
  "translations into",
  "reading level",
  "ebooks",
];

function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function normalizeForComparison(input: string): string {
  return stripDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function doesTitleMatch(targetTitle: string, candidateTitle?: string): boolean {
  if (!candidateTitle) return false;
  const target = normalizeForComparison(cleanSearchQuery(targetTitle));
  const candidate = normalizeForComparison(candidateTitle);
  if (!target || !candidate) return false;

  if (candidate.includes(target) || target.includes(candidate)) {
    return true;
  }

  const targetWords = target.split(" ").filter((w) => w.length >= 2);
  if (targetWords.length === 0) return false;

  const candidateWords = new Set(candidate.split(" "));
  const matchedCount = targetWords.filter((w) => candidateWords.has(w)).length;
  return matchedCount / targetWords.length >= 0.7;
}

function cleanSearchQuery(rawTitle: string): string {
  return rawTitle
    .replace(/^\d+[\s._-]+/, "")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\([^)]*\)/g, " ")
    .replace(
      /\b(z-lib|z-library|libgen|pdfdrive|annas-archive|dtv-ebook|sachvui|tve-4u|nhasachmienphi|downloadsach|ebook|epub|pdf)\b/gi,
      " "
    )
    .replace(/\.[a-z0-9]{2,4}$/i, " ")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isUsableLocalAuthor(author: string | null): author is string {
  if (!author) return false;
  const trimmed = author.trim();
  if (trimmed.length <= 3) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower === "unknown" ||
    lower === "admin" ||
    lower === "user" ||
    lower === "calibre"
  ) {
    return false;
  }
  return true;
}

function formatSubjectsToGenre(subjects?: string[]): string | null {
  if (!subjects || subjects.length === 0) return null;

  const picked: string[] = [];
  const seenLower = new Set<string>();

  for (const raw of subjects) {
    const cleaned = raw.replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length > 38) continue;
    if (
      cleaned.includes("=") ||
      cleaned.includes("/") ||
      cleaned.includes("--")
    ) {
      continue;
    }

    const lower = cleaned.toLowerCase();
    if (
      lower === "books" ||
      IGNORED_SUBJECT_PATTERNS.some((pattern) => lower.includes(pattern)) ||
      seenLower.has(lower)
    ) {
      continue;
    }

    seenLower.add(lower);
    const formatted = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    picked.push(formatted);
    if (picked.length === 3) break;
  }

  return picked.length > 0 ? picked.join(", ") : null;
}

function stripHtmlTagsToPlainText(input: string): string {
  if (!input.includes("<") && !input.includes("&")) {
    return input;
  }
  try {
    const normalizedBreaks = input
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\s*\/p\s*>/gi, "\n\n")
      .replace(/<\s*\/div\s*>/gi, "\n")
      .replace(/<\s*li\s*>/gi, "• ")
      .replace(/<\s*\/li\s*>/gi, "\n");
    const doc = new DOMParser().parseFromString(normalizedBreaks, "text/html");
    return doc.body.textContent ?? input;
  } catch {
    return input.replace(/<[^>]+>/g, " ");
  }
}

function cleanDescriptionText(text: string): string | null {
  const plain = stripHtmlTagsToPlainText(text)
    .replace(/\r\n/g, "\n")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\(\[source\]\[\d+\]\)/gi, "")
    .replace(/^\[\d+\]:\s*https?:\/\/.*$/gm, "")
    .replace(/----------[\s\S]*$/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return plain.length >= 25 ? plain : null;
}

function extractTextValue(
  raw: string | string[] | { value?: string } | undefined
): string | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    return cleanDescriptionText(raw);
  }
  if (Array.isArray(raw)) {
    const first = raw.find((item) => typeof item === "string" && item.trim());
    return first ? cleanDescriptionText(first) : null;
  }
  if (typeof raw === "object" && typeof raw.value === "string") {
    return cleanDescriptionText(raw.value);
  }
  return null;
}

function normalizeBinaryBuffer(raw: unknown): ArrayBuffer | null {
  if (raw instanceof ArrayBuffer) return raw;
  if (ArrayBuffer.isView(raw)) {
    const view = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    const copy = new Uint8Array(view.byteLength);
    copy.set(view);
    return copy.buffer;
  }
  if (Array.isArray(raw)) {
    return new Uint8Array(raw).buffer;
  }
  return null;
}

async function queryOpenLibraryDocs(
  paramName: "title" | "q",
  query: string,
  signal?: AbortSignal
): Promise<OpenLibrarySearchDoc[]> {
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set(paramName, query);
  url.searchParams.set("limit", "10");
  url.searchParams.set(
    "fields",
    "key,title,author_name,subject,first_sentence,edition_count"
  );

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) return [];
  const data = (await response.json()) as OpenLibrarySearchResponse;
  return data.docs ?? [];
}

async function fetchDescriptionFromOpenLibraryWork(
  workKey: string,
  signal?: AbortSignal
): Promise<{ description: string | null; subjects?: string[] }> {
  let description: string | null = null;
  let subjects: string[] | undefined;

  const workRes = await fetch(`https://openlibrary.org${workKey}.json`, {
    headers: { Accept: "application/json" },
    signal,
  });

  if (workRes.ok) {
    const workData = (await workRes.json()) as OpenLibraryWorkResponse;
    description = extractTextValue(workData.description);
    if (!description && workData.excerpts) {
      for (const item of workData.excerpts) {
        const excerpt = extractTextValue(item.excerpt);
        if (excerpt) {
          description = excerpt;
          break;
        }
      }
    }
    subjects = workData.subjects;
  }

  if (!description) {
    const editionsRes = await fetch(
      `https://openlibrary.org${workKey}/editions.json?limit=8`,
      {
        headers: { Accept: "application/json" },
        signal,
      }
    );
    if (editionsRes.ok) {
      const editionsData =
        (await editionsRes.json()) as OpenLibraryEditionsResponse;
      for (const edition of editionsData.entries ?? []) {
        const candidateDesc =
          extractTextValue(edition.description) ??
          extractTextValue(edition.notes);
        if (candidateDesc) {
          description = candidateDesc;
          break;
        }
      }
      if (!subjects) {
        subjects = editionsData.entries?.find(
          (ed) => ed.subjects && ed.subjects.length > 0
        )?.subjects;
      }
    }
  }

  return { description, subjects };
}

async function searchOpenLibraryLayer(
  cleanedTitle: string,
  localAuthor: string | null,
  signal?: AbortSignal
): Promise<OpenLibraryBookInfo> {
  const shortTitle = cleanedTitle.split(/[:\-–—]/)[0]?.trim() || cleanedTitle;

  const [titleDocs, generalDocs] = await Promise.all([
    queryOpenLibraryDocs("title", cleanedTitle, signal),
    queryOpenLibraryDocs(
      "q",
      isUsableLocalAuthor(localAuthor)
        ? `${shortTitle} ${localAuthor}`
        : shortTitle,
      signal
    ),
  ]);

  const seenKeys = new Set<string>();
  const mergedDocs: OpenLibrarySearchDoc[] = [];
  for (const doc of [...titleDocs, ...generalDocs]) {
    const id = doc.key ?? `${doc.title}-${doc.author_name?.[0] ?? ""}`;
    if (seenKeys.has(id)) continue;
    if (doc.title && !doesTitleMatch(shortTitle, doc.title) && !doesTitleMatch(cleanedTitle, doc.title)) {
      continue;
    }
    seenKeys.add(id);
    mergedDocs.push(doc);
  }

  if (mergedDocs.length === 0) {
    return { author: null, genre: null, description: null };
  }

  const normalizedLocalAuthor = isUsableLocalAuthor(localAuthor)
    ? normalizeForComparison(localAuthor)
    : null;

  // Prefer matching author, then highest edition_count (canonical works have the richest metadata)
  mergedDocs.sort((a, b) => {
    if (normalizedLocalAuthor) {
      const aMatch = Boolean(
        a.author_name?.some((n) => {
          const norm = normalizeForComparison(n);
          return (
            norm.includes(normalizedLocalAuthor) ||
            normalizedLocalAuthor.includes(norm)
          );
        })
      );
      const bMatch = Boolean(
        b.author_name?.some((n) => {
          const norm = normalizeForComparison(n);
          return (
            norm.includes(normalizedLocalAuthor) ||
            normalizedLocalAuthor.includes(norm)
          );
        })
      );
      if (aMatch !== bMatch) return aMatch ? -1 : 1;
    }
    return (b.edition_count ?? 0) - (a.edition_count ?? 0);
  });

  let author: string | null = null;
  let genre: string | null = null;
  let description: string | null = null;

  const primary = mergedDocs[0];
  if (primary.author_name && primary.author_name.length > 0) {
    author = primary.author_name.slice(0, 2).join(", ");
  }
  genre = formatSubjectsToGenre(primary.subject);

  const workCandidates = mergedDocs
    .filter((d) => d.key?.startsWith("/works/"))
    .slice(0, 4);

  for (const doc of workCandidates) {
    if (!doc.key) continue;
    const workInfo = await fetchDescriptionFromOpenLibraryWork(doc.key, signal);
    if (!genre && workInfo.subjects) {
      genre =
        formatSubjectsToGenre(workInfo.subjects) ??
        formatSubjectsToGenre(doc.subject);
    }
    if (workInfo.description) {
      description = workInfo.description;
      if (doc.author_name && doc.author_name.length > 0) {
        author = doc.author_name.slice(0, 2).join(", ");
      }
      break;
    }
  }

  if (!description) {
    for (const doc of mergedDocs) {
      const firstSentence = extractTextValue(doc.first_sentence);
      if (firstSentence) {
        description = firstSentence;
        break;
      }
    }
  }

  return { author, genre, description };
}

async function searchAppleBooksLayer(
  cleanedTitle: string,
  signal?: AbortSignal
): Promise<OpenLibraryBookInfo> {
  for (const country of ["us", "vn"]) {
    try {
      const url = new URL("https://itunes.apple.com/search");
      url.searchParams.set("term", cleanedTitle);
      url.searchParams.set("media", "ebook");
      url.searchParams.set("entity", "ebook");
      url.searchParams.set("country", country);
      url.searchParams.set("limit", "6");

      const res = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
        signal,
      });
      if (!res.ok) continue;

      const data = (await res.json()) as ItunesSearchResponse;
      const match = (data.results ?? []).find(
        (item) =>
          doesTitleMatch(cleanedTitle, item.trackName) &&
          item.description &&
          cleanDescriptionText(item.description)
      );

      if (match) {
        return {
          author: match.artistName?.trim() || null,
          genre: formatSubjectsToGenre(match.genres),
          description: match.description
            ? cleanDescriptionText(match.description)
            : null,
        };
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
    }
  }

  return { author: null, genre: null, description: null };
}

async function searchGoogleBooksLayer(
  cleanedTitle: string,
  signal?: AbortSignal
): Promise<OpenLibraryBookInfo> {
  try {
    const url = new URL("https://www.googleapis.com/books/v1/volumes");
    url.searchParams.set("q", cleanedTitle);
    url.searchParams.set("maxResults", "6");

    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal,
    });
    if (!res.ok) return { author: null, genre: null, description: null };

    const data = (await res.json()) as GoogleBooksResponse;
    const match = (data.items ?? []).find(
      (item) =>
        doesTitleMatch(cleanedTitle, item.volumeInfo?.title) &&
        item.volumeInfo?.description &&
        cleanDescriptionText(item.volumeInfo.description)
    );

    const info = match?.volumeInfo;
    if (!info) return { author: null, genre: null, description: null };

    return {
      author:
        info.authors && info.authors.length > 0
          ? info.authors.slice(0, 2).join(", ")
          : null,
      genre: formatSubjectsToGenre(info.categories),
      description: info.description
        ? cleanDescriptionText(info.description)
        : null,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    return { author: null, genre: null, description: null };
  }
}

async function searchWikipediaLayer(
  cleanedTitle: string,
  signal?: AbortSignal
): Promise<string | null> {
  for (const lang of ["vi", "en"]) {
    try {
      const searchUrl = new URL(`https://${lang}.wikipedia.org/w/api.php`);
      searchUrl.searchParams.set("action", "query");
      searchUrl.searchParams.set("list", "search");
      searchUrl.searchParams.set(
        "srsearch",
        lang === "vi" ? `${cleanedTitle} sách` : `${cleanedTitle} book`
      );
      searchUrl.searchParams.set("srlimit", "4");
      searchUrl.searchParams.set("format", "json");
      searchUrl.searchParams.set("origin", "*");

      const searchRes = await fetch(searchUrl.toString(), { signal });
      if (!searchRes.ok) continue;

      const searchData = (await searchRes.json()) as WikiSearchResponse;
      const hit = (searchData.query?.search ?? []).find((item) => {
        if (!item.title) return false;
        const strippedWikiSuffix = item.title.replace(/\s*\([^)]*\)\s*$/, "");
        return doesTitleMatch(cleanedTitle, strippedWikiSuffix);
      });

      if (!hit?.title) continue;

      const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        hit.title
      )}`;
      const summaryRes = await fetch(summaryUrl, {
        headers: { Accept: "application/json" },
        signal,
      });
      if (!summaryRes.ok) continue;

      const summaryData = (await summaryRes.json()) as WikiSummaryResponse;
      if (summaryData.type === "disambiguation") continue;

      const cleaned = summaryData.extract
        ? cleanDescriptionText(summaryData.extract)
        : null;
      if (cleaned) return cleaned;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
    }
  }

  return null;
}

async function extractLocalFileExcerpt(
  storedPath: string,
  format: BookFormat
): Promise<string | null> {
  try {
    const raw = await invoke<unknown>("read_book_bytes", { storedPath });
    const buffer = normalizeBinaryBuffer(raw);
    if (!buffer) return null;

    if (format === "epub") {
      const { default: ePub } = await import("epubjs");
      const book = ePub(buffer);
      try {
        await book.ready;
        const meta = await book.loaded.metadata;
        if (meta?.description) {
          const cleanedMetaDesc = cleanDescriptionText(meta.description);
          if (cleanedMetaDesc) return cleanedMetaDesc;
        }
      } finally {
        book.destroy();
      }
      return null;
    }

    // PDF: check Subject metadata or extract clean opening prose from early pages
    const [pdfjs, workerModule] = await Promise.all([
      import("pdfjs-dist"),
      import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    ]);
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    try {
      const pdf = await loadingTask.promise;

      try {
        const meta = await pdf.getMetadata();
        const info = meta?.info as Record<string, unknown> | undefined;
        if (typeof info?.Subject === "string") {
          const subjectDesc = cleanDescriptionText(info.Subject);
          if (subjectDesc && subjectDesc.length >= 50) {
            return subjectDesc;
          }
        }
      } catch {
        // Ignore malformed PDF metadata
      }

      const maxPageToScan = Math.min(pdf.numPages, 8);
      for (let pageNum = 1; pageNum <= maxPageToScan; pageNum += 1) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        page.cleanup();

        const rawLines = textContent.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();

        // Skip cover/copyright/TOC pages that have very little continuous prose
        if (rawLines.length < 220) continue;
        const lower = rawLines.toLowerCase();
        if (
          lower.includes("all rights reserved") ||
          lower.includes("table of contents") ||
          lower.includes("mục lục")
        ) {
          continue;
        }

        const snippet =
          rawLines.length > 620
            ? `${rawLines.slice(0, 620).replace(/\s+\S*$/, "")}...`
            : rawLines;
        return cleanDescriptionText(snippet);
      }
      return null;
    } finally {
      await loadingTask.destroy();
    }
  } catch {
    return null;
  }
}

export async function fetchBookInfoFromOpenLibrary(
  title: string,
  localAuthor: string | null,
  options?: {
    storedPath?: string;
    format?: BookFormat;
    signal?: AbortSignal;
  }
): Promise<OpenLibraryBookInfo> {
  const signal = options?.signal;
  const cleanedTitle = cleanSearchQuery(title) || title.trim();

  // 1. Primary: Open Library (multi-work + edition_count ranking + editions fallback)
  const openLib = await searchOpenLibraryLayer(
    cleanedTitle,
    localAuthor,
    signal
  );

  let author =
    openLib.author || (isUsableLocalAuthor(localAuthor) ? localAuthor : null);
  let genre = openLib.genre;
  let description = openLib.description;

  // 2. Embedded EPUB publisher blurb (instant & offline when present)
  if (!description && options?.format === "epub" && options.storedPath) {
    description = await extractLocalFileExcerpt(options.storedPath, "epub");
  }

  // 3. Apple Books Search API (US + VN stores, keyless & reliable)
  if (!description || !author || !genre) {
    const apple = await searchAppleBooksLayer(cleanedTitle, signal);
    author = author || apple.author;
    genre = genre || apple.genre;
    description = description || apple.description;
  }

  // 4. Google Books API
  if (!description || !author || !genre) {
    const google = await searchGoogleBooksLayer(cleanedTitle, signal);
    author = author || google.author;
    genre = genre || google.genre;
    description = description || google.description;
  }

  // 5. Wikipedia Summary API (vi + en, great for Vietnamese & classic titles)
  if (!description) {
    description = await searchWikipediaLayer(cleanedTitle, signal);
  }

  // 6. Local PDF opening prose excerpt so every book has a meaningful preview
  if (!description && options?.format === "pdf" && options.storedPath) {
    description = await extractLocalFileExcerpt(options.storedPath, "pdf");
  }

  return {
    author,
    genre,
    description,
  };
}
