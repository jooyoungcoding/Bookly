import { invoke } from "@tauri-apps/api/core";
import type { BookFormat } from "../../library/services/libraryDb";

export interface ResolvedBookIdentity {
  title: string | null;
  author: string | null;
  networkOk: boolean;
}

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

interface ItunesSearchResponse {
  results?: Array<{
    trackName?: string;
    artistName?: string;
    genres?: string[];
    description?: string;
  }>;
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{
      title?: string;
    }>;
  };
}

interface WikiSummaryResponse {
  type?: string;
  title?: string;
  extract?: string;
}

const JUNK_SITE_TOKENS_REGEX =
  /\b(teachvn|z-lib|z-library|zlib|libgen|pdfdrive|annas-archive|dtv-ebook|dtvebook|sachvui|tve-4u|tve4u|nhasachmienphi|thuviensach|thuvienpdf|downloadsach|gacsach|wattpad|tailieu|oceanofpdf|sachhayonline|vdoc|123doc|scribd|ebook|ebooks|epub|pdf|mobi|azw3)\b/gi;

const DOMAIN_TOKEN_REGEX = /\b[a-z0-9-]+\.(com|vn|net|org|io|info|edu)\b/gi;

const JUNK_AUTHOR_VALUES = new Set([
  "unknown",
  "unknown author",
  "anonymous",
  "admin",
  "administrator",
  "user",
  "owner",
  "author",
  "calibre",
  "microsoft",
  "acrobat",
  "scanner",
  "ebook",
  "pdf",
  "epub",
  "teachvn",
  "sachvui",
  "dtv-ebook",
  "none",
  "null",
  "n/a",
]);

function stripDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function hasDiacritics(input: string): boolean {
  return /[^\u0000-\u007f]/.test(input);
}

function normalizeForComparison(input: string): string {
  return stripDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isUsableBookAuthor(
  author: string | null | undefined
): author is string {
  if (!author) return false;
  const trimmed = author.replace(/\s+/g, " ").trim();
  if (trimmed.length <= 3) return false;

  const lower = trimmed.toLowerCase();
  if (JUNK_AUTHOR_VALUES.has(lower)) return false;
  if (JUNK_SITE_TOKENS_REGEX.test(lower)) {
    JUNK_SITE_TOKENS_REGEX.lastIndex = 0;
    return false;
  }
  JUNK_SITE_TOKENS_REGEX.lastIndex = 0;

  const lettersOnly = trimmed.replace(/[^a-zA-ZÀ-ỹ]/g, "");
  if (lettersOnly.length < 3) return false;

  return true;
}

export function cleanBookTitle(rawTitle: string): string {
  let cleaned = rawTitle
    .replace(/\.(pdf|epub|mobi|azw3|djvu)$/i, " ")
    .replace(/[_]+/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(
      /\((?:[^)]*(?:ebook|pdf|epub|z-lib|teachvn|sachvui|http|www\.)[^)]*)\)/gi,
      " "
    )
    .replace(/^(?:\d+[\s._-]+)+/, "")
    .replace(DOMAIN_TOKEN_REGEX, " ")
    .replace(JUNK_SITE_TOKENS_REGEX, " ");

  JUNK_SITE_TOKENS_REGEX.lastIndex = 0;
  DOMAIN_TOKEN_REGEX.lastIndex = 0;

  cleaned = cleaned
    .replace(/^[\s\-–—_:.,|]+/, "")
    .replace(/[\s\-–—_:.,|]+$/, "")
    .replace(/\s+/g, " ")
    .trim();

  // Strip a single-token uploader/site prefix attached with a hyphen, e.g. "SiteTag-Muon Kiep Nhan Sinh"
  const prefixHyphenMatch = cleaned.match(
    /^([A-Za-z0-9]{2,15})\s*-\s*([A-Za-zÀ-ỹ0-9]+(?:\s+[A-Za-zÀ-ỹ0-9-]+)+)$/
  );
  if (prefixHyphenMatch) {
    cleaned = prefixHyphenMatch[2].trim();
  }

  if (!cleaned.includes(" ") && cleaned.includes("-")) {
    cleaned = cleaned.replace(/-+/g, " ");
  } else {
    cleaned = cleaned.replace(/([A-Za-zÀ-ỹ])-([A-Za-zÀ-ỹ])/g, "$1 $2");
  }

  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned || rawTitle.trim();
}

export function needsMetadataEnrichment(
  title: string,
  author: string | null
): boolean {
  if (!isUsableBookAuthor(author)) {
    return true;
  }
  if (!hasDiacritics(title)) {
    return true;
  }
  if (/^\d+[\s._-]/.test(title.trim())) {
    return true;
  }
  if (/[_]/.test(title) || /[A-Za-z]-[A-Za-z]/.test(title)) {
    return true;
  }
  const hasJunk = JUNK_SITE_TOKENS_REGEX.test(title);
  JUNK_SITE_TOKENS_REGEX.lastIndex = 0;
  return hasJunk;
}

function buildSearchCandidates(rawTitle: string): string[] {
  const candidates: string[] = [];
  const pushUnique = (val: string) => {
    const v = val.replace(/\s+/g, " ").trim();
    if (
      v.length >= 2 &&
      !candidates.some((c) => c.toLowerCase() === v.toLowerCase())
    ) {
      candidates.push(v);
    }
  };

  const primary = cleanBookTitle(rawTitle);
  pushUnique(primary);

  const parts = primary
    .split(/\s*[:\-–—]\s*/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 3);
  if (parts.length >= 2) {
    const sorted = [...parts].sort(
      (a, b) => b.split(" ").length - a.split(" ").length
    );
    for (const part of sorted) {
      pushUnique(part);
    }
  }

  return candidates.slice(0, 2);
}

function doesTitleMatch(queryTitle: string, candidateTitle?: string): boolean {
  if (!candidateTitle) return false;
  const target = normalizeForComparison(queryTitle);
  const candidate = normalizeForComparison(candidateTitle);
  if (!target || !candidate) return false;

  if (candidate === target) return true;
  if (candidate.includes(target) || target.includes(candidate)) {
    const shorter = Math.min(target.length, candidate.length);
    const longer = Math.max(target.length, candidate.length);
    if (shorter / longer >= 0.38 || shorter >= 8) {
      return true;
    }
  }

  const targetWords = target.split(" ").filter((w) => w.length >= 2);
  if (targetWords.length === 0) return false;

  const candidateWords = new Set(candidate.split(" "));
  const matchedCount = targetWords.filter((w) => candidateWords.has(w)).length;
  return matchedCount / targetWords.length >= 0.75;
}

function normalizeRemoteTitle(
  rawRemoteTitle: string,
  queryTitle: string
): string {
  let trimmed = rawRemoteTitle.replace(/\s+/g, " ").trim();
  const withoutTrailingParen = trimmed
    .replace(/\s*\([^)]{6,}\)\s*$/, "")
    .trim();
  if (withoutTrailingParen && doesTitleMatch(queryTitle, withoutTrailingParen)) {
    trimmed = withoutTrailingParen;
  }
  return trimmed;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs = 4200
): Promise<T | null> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

async function searchOpenLibrary(
  query: string,
  usableAuthor: string | null
): Promise<ResolvedBookIdentity> {
  const titleUrl = new URL("https://openlibrary.org/search.json");
  titleUrl.searchParams.set("title", query);
  titleUrl.searchParams.set("limit", "10");
  titleUrl.searchParams.set("fields", "key,title,author_name,edition_count");

  const generalUrl = new URL("https://openlibrary.org/search.json");
  generalUrl.searchParams.set(
    "q",
    usableAuthor ? `${query} ${usableAuthor}` : query
  );
  generalUrl.searchParams.set("limit", "10");
  generalUrl.searchParams.set("fields", "key,title,author_name,edition_count");

  const [byTitle, byGeneral] = await Promise.all([
    fetchJsonWithTimeout<OpenLibrarySearchResponse>(titleUrl.toString(), 4500),
    fetchJsonWithTimeout<OpenLibrarySearchResponse>(generalUrl.toString(), 4500),
  ]);

  const networkOk = Boolean(byTitle || byGeneral);
  const allDocs = [...(byTitle?.docs ?? []), ...(byGeneral?.docs ?? [])].filter(
    (doc) => doesTitleMatch(query, doc.title)
  );

  if (allDocs.length === 0) {
    return { title: null, author: null, networkOk };
  }

  const normalizedLocalAuthor = usableAuthor
    ? normalizeForComparison(usableAuthor)
    : null;

  allDocs.sort((a, b) => {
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

    const aAccent = a.title ? hasDiacritics(a.title) : false;
    const bAccent = b.title ? hasDiacritics(b.title) : false;
    if (aAccent !== bAccent) return aAccent ? -1 : 1;

    const aHasAuthor = Boolean(a.author_name && a.author_name.length > 0);
    const bHasAuthor = Boolean(b.author_name && b.author_name.length > 0);
    if (aHasAuthor !== bHasAuthor) return aHasAuthor ? -1 : 1;

    return (b.edition_count ?? 0) - (a.edition_count ?? 0);
  });

  const best = allDocs[0];
  const resolvedTitle = best.title
    ? normalizeRemoteTitle(best.title, query)
    : null;
  const resolvedAuthor =
    best.author_name && best.author_name.length > 0
      ? best.author_name
          .filter((a) => isUsableBookAuthor(a))
          .slice(0, 2)
          .join(", ") || null
      : null;

  return { title: resolvedTitle, author: resolvedAuthor, networkOk };
}

async function searchGoogleBooks(query: string): Promise<ResolvedBookIdentity> {
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", "8");

  const data = await fetchJsonWithTimeout<GoogleBooksResponse>(
    url.toString(),
    4000
  );
  if (!data) return { title: null, author: null, networkOk: false };

  const matches = (data.items ?? []).filter((item) =>
    doesTitleMatch(query, item.volumeInfo?.title)
  );
  if (matches.length === 0) {
    return { title: null, author: null, networkOk: true };
  }

  matches.sort((a, b) => {
    const aAccent = a.volumeInfo?.title
      ? hasDiacritics(a.volumeInfo.title)
      : false;
    const bAccent = b.volumeInfo?.title
      ? hasDiacritics(b.volumeInfo.title)
      : false;
    if (aAccent !== bAccent) return aAccent ? -1 : 1;

    const aHasAuthor = Boolean(a.volumeInfo?.authors?.length);
    const bHasAuthor = Boolean(b.volumeInfo?.authors?.length);
    if (aHasAuthor !== bHasAuthor) return aHasAuthor ? -1 : 1;
    return 0;
  });

  const info = matches[0].volumeInfo;
  if (!info) return { title: null, author: null, networkOk: true };

  const title = info.title ? normalizeRemoteTitle(info.title, query) : null;
  const author =
    info.authors && info.authors.length > 0
      ? info.authors
          .filter((a) => isUsableBookAuthor(a))
          .slice(0, 2)
          .join(", ") || null
      : null;

  return { title, author, networkOk: true };
}

async function searchAppleBooks(query: string): Promise<ResolvedBookIdentity> {
  const [vnData, usData] = await Promise.all(
    ["vn", "us"].map((country) => {
      const url = new URL("https://itunes.apple.com/search");
      url.searchParams.set("term", query);
      url.searchParams.set("media", "ebook");
      url.searchParams.set("entity", "ebook");
      url.searchParams.set("country", country);
      url.searchParams.set("limit", "6");
      return fetchJsonWithTimeout<ItunesSearchResponse>(url.toString(), 3800);
    })
  );

  const networkOk = Boolean(vnData || usData);
  const combined = [...(vnData?.results ?? []), ...(usData?.results ?? [])];
  const match = combined.find((item) => doesTitleMatch(query, item.trackName));
  if (!match) {
    return { title: null, author: null, networkOk };
  }

  const title = match.trackName
    ? normalizeRemoteTitle(match.trackName, query)
    : null;
  const author = isUsableBookAuthor(match.artistName)
    ? match.artistName.trim()
    : null;

  return { title, author, networkOk };
}

function extractWikiAuthorFromExtract(extract?: string): string | null {
  if (!extract) return null;
  const firstSentences = extract
    .split(/(?<=[.!?])\s+/)
    .slice(0, 2)
    .join(" ");

  const patterns = [
    /(?:do|bởi)\s+(?:nhà văn|tác giả|giáo sư|tiến sĩ|dịch giả|học giả)?\s*(?:\p{Lu}[\p{L}.-]+(?:\s+\p{Lu}[\p{L}.-]+)*\s*-\s*)?(\p{Lu}\p{L}+(?:\s+\p{Lu}\p{L}+){1,4})\s+(?:viết|biên soạn|sáng tác|chấp bút|phóng tác|ấn hành)/iu,
    /(?:tác phẩm|cuốn sách|tiểu thuyết|tập truyện|sách)\s+(?:[^,.]{0,40}?\s+)?của\s+(?:nhà văn|tác giả|giáo sư|tiến sĩ)?\s*(\p{Lu}\p{L}+(?:\s+\p{Lu}\p{L}+){1,4})/iu,
    /\bby\s+(?:[A-Za-z-]+\s+){0,2}?([A-Z][\p{L}.]+(?:\s+[A-Z][\p{L}.]+){1,3})/u,
  ];

  for (const re of patterns) {
    const match = firstSentences.match(re);
    if (match?.[1] && isUsableBookAuthor(match[1])) {
      return match[1].replace(/[.]+$/, "").trim();
    }
  }
  return null;
}

async function searchWikipedia(query: string): Promise<ResolvedBookIdentity> {
  for (const lang of ["vi", "en"]) {
    const searchUrl = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    searchUrl.searchParams.set("action", "query");
    searchUrl.searchParams.set("list", "search");
    searchUrl.searchParams.set(
      "srsearch",
      lang === "vi" ? `${query} sách` : `${query} book`
    );
    searchUrl.searchParams.set("srlimit", "5");
    searchUrl.searchParams.set("format", "json");
    searchUrl.searchParams.set("origin", "*");

    const searchData = await fetchJsonWithTimeout<WikiSearchResponse>(
      searchUrl.toString(),
      3500
    );
    const hit = (searchData?.query?.search ?? []).find((item) => {
      if (!item.title) return false;
      const strippedSuffix = item.title.replace(/\s*\([^)]*\)\s*$/, "");
      return doesTitleMatch(query, strippedSuffix);
    });

    if (!hit?.title) continue;

    const cleanHitTitle = hit.title.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      hit.title
    )}`;
    const summaryData = await fetchJsonWithTimeout<WikiSummaryResponse>(
      summaryUrl,
      3500
    );
    if (summaryData?.type === "disambiguation") continue;

    const extractedAuthor = extractWikiAuthorFromExtract(summaryData?.extract);
    return {
      title: cleanHitTitle || null,
      author: extractedAuthor,
      networkOk: true,
    };
  }

  return { title: null, author: null, networkOk: false };
}

export async function fetchCanonicalBookMetadata(
  rawTitle: string,
  localAuthor: string | null
): Promise<ResolvedBookIdentity> {
  const usableAuthor = isUsableBookAuthor(localAuthor)
    ? localAuthor.trim()
    : null;
  const candidates = buildSearchCandidates(rawTitle);
  const cleanedFallbackTitle = cleanBookTitle(rawTitle);

  if (candidates.length === 0) {
    return {
      title: cleanedFallbackTitle || null,
      author: usableAuthor,
      networkOk: false,
    };
  }

  const inputLackedAccents = !hasDiacritics(cleanedFallbackTitle);

  for (const query of candidates) {
    const [openLib, google, apple, wiki] = await Promise.all([
      searchOpenLibrary(query, usableAuthor),
      searchGoogleBooks(query),
      searchAppleBooks(query),
      searchWikipedia(query),
    ]);

    const sources = [openLib, google, apple, wiki];
    const networkOk = sources.some((s) => s.networkOk);

    // Pick title: prioritize accented match when original filename was ASCII, else Open Library first
    let bestTitle: string | null = null;
    if (inputLackedAccents) {
      bestTitle =
        sources.find((s) => s.title && hasDiacritics(s.title))?.title ??
        sources.find((s) => Boolean(s.title))?.title ??
        null;
    } else {
      bestTitle = sources.find((s) => Boolean(s.title))?.title ?? null;
    }

    // Pick author: Open Library -> Google Books -> Apple Books -> Wikipedia -> usable local author
    const bestAuthor =
      openLib.author ||
      google.author ||
      apple.author ||
      wiki.author ||
      usableAuthor;

    if (bestTitle || bestAuthor) {
      return {
        title: bestTitle || cleanedFallbackTitle || null,
        author: bestAuthor,
        networkOk,
      };
    }
  }

  return {
    title: cleanedFallbackTitle || null,
    author: usableAuthor,
    networkOk: false,
  };
}

const CHECKED_BOOKS_STORAGE_KEY = "bookly.desktop.olCheckedIds.v4";

export function getCheckedMetadataBookIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(CHECKED_BOOKS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === "string"));
    }
  } catch {
    // Ignore storage read error
  }
  return new Set();
}

export function markMetadataBookIdChecked(bookId: string): void {
  try {
    const set = getCheckedMetadataBookIds();
    if (set.has(bookId)) return;
    set.add(bookId);
    const trimmed = [...set].slice(-500);
    window.localStorage.setItem(
      CHECKED_BOOKS_STORAGE_KEY,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage write error
  }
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

async function fetchOpenLibraryDetailLayer(
  query: string,
  usableAuthor: string | null
): Promise<OpenLibraryBookInfo> {
  const searchUrl = new URL("https://openlibrary.org/search.json");
  searchUrl.searchParams.set(
    "q",
    usableAuthor ? `${query} ${usableAuthor}` : query
  );
  searchUrl.searchParams.set("limit", "8");
  searchUrl.searchParams.set(
    "fields",
    "key,title,author_name,subject,first_sentence,edition_count"
  );

  const data = await fetchJsonWithTimeout<OpenLibrarySearchResponse>(
    searchUrl.toString(),
    4800
  );
  const docs = (data?.docs ?? []).filter((doc) =>
    doesTitleMatch(query, doc.title)
  );
  if (docs.length === 0) {
    return { author: null, genre: null, description: null };
  }

  docs.sort((a, b) => (b.edition_count ?? 0) - (a.edition_count ?? 0));

  const primary = docs[0];
  let author =
    primary.author_name && primary.author_name.length > 0
      ? primary.author_name
          .filter((n) => isUsableBookAuthor(n))
          .slice(0, 2)
          .join(", ") || null
      : null;
  let genre = formatSubjectsToGenre(primary.subject);
  let description: string | null = null;

  const workCandidates = docs
    .filter((d) => d.key?.startsWith("/works/"))
    .slice(0, 2);

  for (const doc of workCandidates) {
    if (!doc.key) continue;
    const workData = await fetchJsonWithTimeout<OpenLibraryWorkResponse>(
      `https://openlibrary.org${doc.key}.json`,
      4000
    );
    if (workData) {
      description = extractTextValue(workData.description);
      if (!description && workData.excerpts) {
        for (const item of workData.excerpts) {
          const ex = extractTextValue(item.excerpt);
          if (ex) {
            description = ex;
            break;
          }
        }
      }
      if (!genre && workData.subjects) {
        genre = formatSubjectsToGenre(workData.subjects);
      }
    }

    if (!description) {
      const editionsData =
        await fetchJsonWithTimeout<OpenLibraryEditionsResponse>(
          `https://openlibrary.org${doc.key}/editions.json?limit=6`,
          4000
        );
      for (const ed of editionsData?.entries ?? []) {
        const candidateDesc =
          extractTextValue(ed.description) ?? extractTextValue(ed.notes);
        if (candidateDesc) {
          description = candidateDesc;
          break;
        }
      }
    }

    if (description) {
      if (!author && doc.author_name && doc.author_name.length > 0) {
        author =
          doc.author_name
            .filter((n) => isUsableBookAuthor(n))
            .slice(0, 2)
            .join(", ") || null;
      }
      break;
    }
  }

  if (!description) {
    for (const doc of docs) {
      const firstSentence = extractTextValue(doc.first_sentence);
      if (firstSentence) {
        description = firstSentence;
        break;
      }
    }
  }

  return { author, genre, description };
}

async function fetchGoogleBooksDetailLayer(
  query: string
): Promise<OpenLibraryBookInfo> {
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  url.searchParams.set("q", query);
  url.searchParams.set("maxResults", "6");

  const data = await fetchJsonWithTimeout<GoogleBooksResponse>(
    url.toString(),
    4200
  );
  const matches = (data?.items ?? []).filter((item) =>
    doesTitleMatch(query, item.volumeInfo?.title)
  );
  if (matches.length === 0) {
    return { author: null, genre: null, description: null };
  }

  const withDesc =
    matches.find(
      (item) =>
        item.volumeInfo?.description &&
        cleanDescriptionText(item.volumeInfo.description)
    ) ?? matches[0];

  const info = withDesc.volumeInfo;
  if (!info) return { author: null, genre: null, description: null };

  return {
    author:
      info.authors && info.authors.length > 0
        ? info.authors
            .filter((n) => isUsableBookAuthor(n))
            .slice(0, 2)
            .join(", ") || null
        : null,
    genre: formatSubjectsToGenre(info.categories),
    description: info.description
      ? cleanDescriptionText(info.description)
      : null,
  };
}

async function fetchAppleBooksDetailLayer(
  query: string
): Promise<OpenLibraryBookInfo> {
  const [vnData, usData] = await Promise.all(
    ["vn", "us"].map((country) => {
      const url = new URL("https://itunes.apple.com/search");
      url.searchParams.set("term", query);
      url.searchParams.set("media", "ebook");
      url.searchParams.set("entity", "ebook");
      url.searchParams.set("country", country);
      url.searchParams.set("limit", "6");
      return fetchJsonWithTimeout<ItunesSearchResponse>(url.toString(), 4000);
    })
  );

  const combined = [...(vnData?.results ?? []), ...(usData?.results ?? [])];
  const matches = combined.filter((item) =>
    doesTitleMatch(query, item.trackName)
  );
  if (matches.length === 0) {
    return { author: null, genre: null, description: null };
  }

  const best =
    matches.find(
      (item) => item.description && cleanDescriptionText(item.description)
    ) ?? matches[0];

  return {
    author: isUsableBookAuthor(best.artistName)
      ? best.artistName.trim()
      : null,
    genre: formatSubjectsToGenre(best.genres),
    description: best.description
      ? cleanDescriptionText(best.description)
      : null,
  };
}

async function fetchWikiDescriptionLayer(
  query: string
): Promise<{ author: string | null; description: string | null }> {
  for (const lang of ["vi", "en"]) {
    const searchUrl = new URL(`https://${lang}.wikipedia.org/w/api.php`);
    searchUrl.searchParams.set("action", "query");
    searchUrl.searchParams.set("list", "search");
    searchUrl.searchParams.set(
      "srsearch",
      lang === "vi" ? `${query} sách` : `${query} book`
    );
    searchUrl.searchParams.set("srlimit", "4");
    searchUrl.searchParams.set("format", "json");
    searchUrl.searchParams.set("origin", "*");

    const searchData = await fetchJsonWithTimeout<WikiSearchResponse>(
      searchUrl.toString(),
      3600
    );
    const hit = (searchData?.query?.search ?? []).find((item) => {
      if (!item.title) return false;
      const stripped = item.title.replace(/\s*\([^)]*\)\s*$/, "");
      return doesTitleMatch(query, stripped);
    });
    if (!hit?.title) continue;

    const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      hit.title
    )}`;
    const summary = await fetchJsonWithTimeout<WikiSummaryResponse>(
      summaryUrl,
      3600
    );
    if (!summary || summary.type === "disambiguation") continue;

    const desc = summary.extract ? cleanDescriptionText(summary.extract) : null;
    const author = extractWikiAuthorFromExtract(summary.extract);
    if (desc || author) {
      return { author, description: desc };
    }
  }

  return { author: null, description: null };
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
  }
): Promise<OpenLibraryBookInfo> {
  const usableAuthor = isUsableBookAuthor(localAuthor)
    ? localAuthor.trim()
    : null;
  const query = cleanBookTitle(title) || title.trim();

  const [openLib, google, apple, wiki] = await Promise.all([
    fetchOpenLibraryDetailLayer(query, usableAuthor),
    fetchGoogleBooksDetailLayer(query),
    fetchAppleBooksDetailLayer(query),
    fetchWikiDescriptionLayer(query),
  ]);

  const author =
    openLib.author ||
    google.author ||
    apple.author ||
    wiki.author ||
    usableAuthor;

  const genre = openLib.genre || apple.genre || google.genre || null;

  let description =
    openLib.description ||
    apple.description ||
    google.description ||
    wiki.description ||
    null;

  if (!description && options?.storedPath && options.format) {
    description = await extractLocalFileExcerpt(
      options.storedPath,
      options.format
    );
  }

  return {
    author,
    genre,
    description,
  };
}
