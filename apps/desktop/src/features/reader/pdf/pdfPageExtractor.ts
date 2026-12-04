import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type {
  ExtractedPageData,
  PageBlockAlign,
  PageBlockRole,
  PageStyleSpan,
  PageTextBlock,
  PageTextSegment,
} from "../types/reader.types";
import { getPdfJsModule } from "./pdfLoader";

interface PdfTextItemLike {
  str: string;
  transform: unknown[];
  width: number;
  height: number;
  fontName: string;
  hasEOL: boolean;
}

interface PositionedGlyphRun {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  hasEOL: boolean;
  normLeft: number;
  normTop: number;
  normWidth: number;
  normHeight: number;
}

interface ReconstructedLine {
  text: string;
  y: number;
  minX: number;
  maxX: number;
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  segments: PageTextSegment[];
  styleSpans: PageStyleSpan[];
}

const BOLD_FONT_PATTERN = /bold|black|heavy|demi|semibold|extrabold/i;
const ITALIC_FONT_PATTERN = /italic|oblique|slanted|inclined/i;

function isTextItem(item: unknown): item is PdfTextItemLike {
  return (
    typeof item === "object" &&
    item !== null &&
    "str" in item &&
    typeof (item as PdfTextItemLike).str === "string" &&
    "transform" in item &&
    Array.isArray((item as PdfTextItemLike).transform)
  );
}

function computeMedian(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function computePercentile(
  values: number[],
  percentile: number,
  fallback: number
): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * percentile))
  );
  return sorted[idx];
}

function isMostlyUppercaseHeading(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 3 || trimmed.length > 120) return false;
  if (/[.]$/.test(trimmed) && trimmed.split(/\s+/).length > 8) return false;
  const letters = trimmed.replace(/[^a-zA-ZÀ-ỹ]/g, "");
  if (letters.length < 3) return false;
  const upperCount = [...letters].filter(
    (ch) => ch === ch.toUpperCase() && ch !== ch.toLowerCase()
  ).length;
  return upperCount / letters.length >= 0.85;
}

function pushMergedStyleSpan(
  list: PageStyleSpan[],
  span: PageStyleSpan
): void {
  if (span.charEnd <= span.charStart) return;
  const prev = list[list.length - 1];
  if (
    prev &&
    prev.bold === span.bold &&
    prev.italic === span.italic &&
    span.charStart <= prev.charEnd + 1
  ) {
    prev.charEnd = Math.max(prev.charEnd, span.charEnd);
    return;
  }
  list.push({ ...span });
}

function joinRunsIntoLineWithSegments(runs: PositionedGlyphRun[]): {
  text: string;
  segments: PageTextSegment[];
  styleSpans: PageStyleSpan[];
} {
  if (runs.length === 0) {
    return { text: "", segments: [], styleSpans: [] };
  }

  const sorted = [...runs].sort((a, b) => a.x - b.x);
  let out = "";
  const rawSegments: PageTextSegment[] = [];
  const rawStyles: PageStyleSpan[] = [];

  let prevEnd = sorted[0].x;
  let prevFontSize = sorted[0].fontSize;

  for (let i = 0; i < sorted.length; i += 1) {
    const run = sorted[i];
    if (!run.str) continue;

    const cleanStr = run.str.replace(/\s+/g, " ");
    if (!cleanStr) continue;

    if (out.length === 0) {
      const trimmedFirst = cleanStr.trimStart();
      if (!trimmedFirst) continue;

      out = trimmedFirst;
      rawSegments.push({
        charStart: 0,
        charEnd: out.length,
        left: run.normLeft,
        top: run.normTop,
        width: run.normWidth,
        height: run.normHeight,
      });
      if (run.isBold || run.isItalic) {
        pushMergedStyleSpan(rawStyles, {
          charStart: 0,
          charEnd: out.length,
          bold: run.isBold,
          italic: run.isItalic,
        });
      }
      prevEnd = run.x + Math.max(0, run.width);
      prevFontSize = run.fontSize;
      continue;
    }

    const gap = run.x - prevEnd;
    const spaceThreshold = Math.max(prevFontSize, run.fontSize) * 0.16;
    const needsSpace =
      gap > spaceThreshold &&
      !out.endsWith(" ") &&
      !out.endsWith("-") &&
      !out.endsWith("—") &&
      !out.endsWith("“") &&
      !out.endsWith("(") &&
      !cleanStr.startsWith(" ") &&
      !/^[,.;:!?)\]}]/.test(cleanStr);

    if (needsSpace) {
      out += " ";
    }

    const piece =
      cleanStr.startsWith(" ") && out.endsWith(" ")
        ? cleanStr.slice(1)
        : cleanStr;

    if (piece.length > 0) {
      const segStart = out.length;
      out += piece;
      const segEnd = out.length;
      rawSegments.push({
        charStart: segStart,
        charEnd: segEnd,
        left: run.normLeft,
        top: run.normTop,
        width: run.normWidth,
        height: run.normHeight,
      });
      if (run.isBold || run.isItalic) {
        pushMergedStyleSpan(rawStyles, {
          charStart: segStart,
          charEnd: segEnd,
          bold: run.isBold,
          italic: run.isItalic,
        });
      }
    }

    prevEnd = Math.max(prevEnd, run.x + Math.max(0, run.width));
    prevFontSize = run.fontSize;
  }

  const finalLine = out.trimEnd();
  const segments = rawSegments
    .map((seg) => ({
      ...seg,
      charEnd: Math.min(seg.charEnd, finalLine.length),
    }))
    .filter((seg) => seg.charEnd > seg.charStart);

  const styleSpans = rawStyles
    .map((sp) => ({
      ...sp,
      charEnd: Math.min(sp.charEnd, finalLine.length),
    }))
    .filter((sp) => sp.charEnd > sp.charStart);

  return { text: finalLine, segments, styleSpans };
}

async function detectImagePresence(
  page: PDFPageProxy
): Promise<{ hasAnyImage: boolean; imageCount: number }> {
  try {
    const { OPS } = await getPdfJsModule();
    const opList = await page.getOperatorList();
    let imageCount = 0;
    for (let i = 0; i < opList.fnArray.length; i += 1) {
      const fn = opList.fnArray[i];
      if (
        fn === OPS.paintImageXObject ||
        fn === OPS.paintInlineImageXObject ||
        fn === OPS.paintImageMaskXObject
      ) {
        imageCount += 1;
      }
    }
    return { hasAnyImage: imageCount > 0, imageCount };
  } catch {
    return { hasAnyImage: false, imageCount: 0 };
  }
}

export async function extractPdfPageData(
  pdf: PDFDocumentProxy,
  pageNumber: number
): Promise<ExtractedPageData> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const pageWidth = Math.max(1, viewport.width);
  const pageHeight = Math.max(1, viewport.height);
  const aspectRatio = pageWidth / pageHeight;

  const textContent = await page.getTextContent();

  const runs: PositionedGlyphRun[] = [];
  for (const rawItem of textContent.items) {
    if (!isTextItem(rawItem)) continue;
    const text = rawItem.str;
    if (!text || text.trim().length === 0) {
      if (rawItem.hasEOL && runs.length > 0) {
        runs[runs.length - 1].hasEOL = true;
      }
      continue;
    }

    const tx = rawItem.transform;
    const scaleX = typeof tx[0] === "number" ? tx[0] : 0;
    const skewY = typeof tx[1] === "number" ? tx[1] : 0;
    const skewX = typeof tx[2] === "number" ? tx[2] : 0;
    const scaleY = typeof tx[3] === "number" ? tx[3] : 0;
    const x = typeof tx[4] === "number" ? tx[4] : 0;
    const y = typeof tx[5] === "number" ? tx[5] : 0;
    const computedSize =
      Math.hypot(scaleX, skewY) || Math.abs(scaleY) || rawItem.height || 11;

    const style = textContent.styles?.[rawItem.fontName];
    const fontDescriptor = `${rawItem.fontName ?? ""} ${style?.fontFamily ?? ""}`;
    const isBold = BOLD_FONT_PATTERN.test(fontDescriptor);
    const hasItalicShear =
      Math.abs(scaleY) > 0.5 && Math.abs(skewX / scaleY) > 0.14;
    const isItalic = ITALIC_FONT_PATTERN.test(fontDescriptor) || hasItalicShear;

    const runWidth =
      rawItem.width > 0 ? rawItem.width : text.length * computedSize * 0.48;
    const ascent =
      style?.ascent && style.ascent > 0 ? Math.min(1.05, style.ascent) : 0.84;
    const descent =
      style?.descent && style.descent < 0
        ? Math.max(-0.35, style.descent)
        : -0.22;

    const [vx1, vy1] = viewport.convertToViewportPoint(
      x,
      y + computedSize * descent
    );
    const [vx2, vy2] = viewport.convertToViewportPoint(
      x + runWidth,
      y + computedSize * ascent
    );

    const normLeft = Math.max(0, Math.min(1, Math.min(vx1, vx2) / pageWidth));
    const normTop = Math.max(0, Math.min(1, Math.min(vy1, vy2) / pageHeight));
    const normWidth = Math.max(
      0.002,
      Math.min(1 - normLeft, Math.abs(vx2 - vx1) / pageWidth)
    );
    const normHeight = Math.max(
      0.006,
      Math.min(1 - normTop, Math.abs(vy2 - vy1) / pageHeight)
    );

    runs.push({
      str: text,
      x,
      y,
      width: runWidth,
      fontSize: computedSize,
      isBold,
      isItalic,
      hasEOL: Boolean(rawItem.hasEOL),
      normLeft,
      normTop,
      normWidth,
      normHeight,
    });
  }

  if (runs.length === 0) {
    const imageInfo =
      pageNumber === 1
        ? { hasAnyImage: true, imageCount: 1 }
        : await detectImagePresence(page);
    return {
      pageNumber,
      aspectRatio,
      hasStructuredText: false,
      isFullBleedImage: pageNumber === 1 || imageInfo.hasAnyImage,
      blocks: [],
    };
  }

  // Sort top-to-bottom (higher PDF y first), then left-to-right
  runs.sort((a, b) => {
    if (Math.abs(b.y - a.y) > Math.min(a.fontSize, b.fontSize) * 0.4) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const rawLines: Array<{
    runs: PositionedGlyphRun[];
    y: number;
    fontSize: number;
  }> = [];
  for (const run of runs) {
    const last = rawLines[rawLines.length - 1];
    const tolerance = last
      ? Math.max(2.2, Math.min(last.fontSize, run.fontSize) * 0.42)
      : 3;

    if (last && Math.abs(last.y - run.y) <= tolerance) {
      last.runs.push(run);
    } else {
      rawLines.push({
        runs: [run],
        y: run.y,
        fontSize: run.fontSize,
      });
    }
  }

  let lines: ReconstructedLine[] = rawLines
    .map((group) => {
      const { text, segments, styleSpans } = joinRunsIntoLineWithSegments(
        group.runs
      );
      const minX = Math.min(...group.runs.map((r) => r.x));
      const maxX = Math.max(
        ...group.runs.map((r) => r.x + Math.max(0, r.width))
      );
      const totalChars = group.runs.reduce((sum, r) => sum + r.str.length, 0);
      const boldChars = group.runs.reduce(
        (sum, r) => sum + (r.isBold ? r.str.length : 0),
        0
      );
      const italicChars = group.runs.reduce(
        (sum, r) => sum + (r.isItalic ? r.str.length : 0),
        0
      );
      const weightedSize =
        totalChars > 0
          ? group.runs.reduce((sum, r) => sum + r.fontSize * r.str.length, 0) /
            totalChars
          : group.fontSize;

      return {
        text,
        y: group.y,
        minX,
        maxX,
        fontSize: weightedSize,
        isBold: totalChars > 0 && boldChars / totalChars >= 0.6,
        isItalic: totalChars > 0 && italicChars / totalChars >= 0.65,
        segments,
        styleSpans,
      };
    })
    .filter((line) => line.text.length > 0);

  // Strip isolated margin running page number if it matches pageNumber
  if (lines.length > 1) {
    const first = lines[0];
    if (first.text === String(pageNumber) && first.y > pageHeight * 0.9) {
      lines = lines.slice(1);
    }
    const last = lines[lines.length - 1];
    if (
      lines.length > 1 &&
      last.text === String(pageNumber) &&
      last.y < pageHeight * 0.1
    ) {
      lines = lines.slice(0, -1);
    }
  }

  const totalExtractedChars = lines.reduce(
    (sum, line) => sum + line.text.length,
    0
  );

  // Lazy image inspection: ONLY inspect operator list when text is very sparse
  if (
    totalExtractedChars === 0 ||
    (pageNumber === 1 && totalExtractedChars < 140) ||
    totalExtractedChars < 45
  ) {
    const imageInfo = await detectImagePresence(page);
    if (
      totalExtractedChars === 0 ||
      (pageNumber === 1 && imageInfo.hasAnyImage && totalExtractedChars < 140) ||
      (imageInfo.hasAnyImage && totalExtractedChars < 45)
    ) {
      return {
        pageNumber,
        aspectRatio,
        hasStructuredText: false,
        isFullBleedImage: pageNumber === 1,
        blocks: [],
      };
    }
  }

  const weightedSizes: number[] = [];
  for (const line of lines) {
    const weight = Math.max(1, Math.min(20, Math.round(line.text.length / 4)));
    for (let w = 0; w < weight; w += 1) {
      weightedSizes.push(line.fontSize);
    }
  }
  const bodyFontSize = computeMedian(weightedSizes, 11);

  const minXs = lines.map((l) => l.minX);
  const maxXs = lines.map((l) => l.maxX);
  const leftMargin = computePercentile(minXs, 0.12, pageWidth * 0.12);
  const rightMargin = computePercentile(maxXs, 0.88, pageWidth * 0.88);
  const contentWidth = Math.max(pageWidth * 0.35, rightMargin - leftMargin);

  const lineSteps: number[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const dy = lines[i - 1].y - lines[i].y;
    if (dy > bodyFontSize * 0.7 && dy < bodyFontSize * 2.4) {
      lineSteps.push(dy);
    }
  }
  const normalLineStep = computeMedian(lineSteps, bodyFontSize * 1.38);

  const lineMeta = lines.map((line) => {
    const lineWidth = Math.max(0, line.maxX - line.minX);
    const leftOffset = Math.max(0, line.minX - leftMargin);
    const rightOffset = Math.max(0, rightMargin - line.maxX);
    const pageCenterOffset = Math.abs(
      (line.minX + line.maxX) / 2 - pageWidth / 2
    );
    const boxCenterOffset = Math.abs(leftOffset - rightOffset);

    const isCentered =
      lineWidth < contentWidth * 0.86 &&
      (boxCenterOffset < contentWidth * 0.11 ||
        pageCenterOffset < pageWidth * 0.06) &&
      leftOffset > bodyFontSize * 0.75;

    const align: PageBlockAlign = isCentered ? "center" : "left";
    const indentRatio =
      !isCentered && leftOffset > bodyFontSize * 0.85
        ? Math.min(0.22, leftOffset / contentWidth)
        : 0;

    const endsShort = line.maxX < rightMargin - contentWidth * 0.16;

    return {
      ...line,
      align,
      indentRatio,
      endsShort,
    };
  });

  const centeredCount = lineMeta.filter((l) => l.align === "center").length;
  const isCenteredPage =
    lineMeta.length >= 4 && centeredCount / lineMeta.length >= 0.65;

  interface DraftParagraph {
    lines: typeof lineMeta;
    gapBefore: number;
  }

  const drafts: DraftParagraph[] = [];
  for (let i = 0; i < lineMeta.length; i += 1) {
    const curr = lineMeta[i];
    if (drafts.length === 0) {
      drafts.push({ lines: [curr], gapBefore: 0 });
      continue;
    }

    const prevDraft = drafts[drafts.length - 1];
    const prev = prevDraft.lines[prevDraft.lines.length - 1];
    const verticalStep = Math.max(0, prev.y - curr.y);

    const largeVerticalGap = verticalStep > normalLineStep * 1.34;
    const fontChanged =
      Math.abs(curr.fontSize - prev.fontSize) > bodyFontSize * 0.12 ||
      curr.isBold !== prev.isBold;
    const alignChanged = curr.align !== prev.align;
    const hasFirstLineIndent = curr.indentRatio > 0.015;
    const prevEndedShort = prev.endsShort;

    const shouldKeepSeparateOnCenteredPage =
      isCenteredPage &&
      (largeVerticalGap || fontChanged || prev.text.length < 55);

    if (
      largeVerticalGap ||
      fontChanged ||
      alignChanged ||
      hasFirstLineIndent ||
      prevEndedShort ||
      shouldKeepSeparateOnCenteredPage
    ) {
      drafts.push({
        lines: [curr],
        gapBefore: verticalStep,
      });
    } else {
      prevDraft.lines.push(curr);
    }
  }

  const blocks: PageTextBlock[] = drafts.map((draft, idx) => {
    let combinedText = "";
    const blockSegments: PageTextSegment[] = [];
    const blockStyles: PageStyleSpan[] = [];

    for (const l of draft.lines) {
      if (combinedText.length === 0) {
        combinedText = l.text;
        for (const s of l.segments) {
          blockSegments.push({ ...s });
        }
        for (const sp of l.styleSpans) {
          pushMergedStyleSpan(blockStyles, sp);
        }
        continue;
      }

      const isHyphenWrap =
        combinedText.endsWith("-") &&
        combinedText.length >= 2 &&
        /[a-zA-Z]$/.test(combinedText.slice(0, -1)) &&
        /^[a-z]/.test(l.text);

      if (isHyphenWrap) {
        combinedText = combinedText.slice(0, -1);
        while (blockSegments.length > 0) {
          const tail = blockSegments[blockSegments.length - 1];
          tail.charEnd = Math.min(tail.charEnd, combinedText.length);
          if (tail.charEnd <= tail.charStart) {
            blockSegments.pop();
          } else {
            break;
          }
        }
        while (blockStyles.length > 0) {
          const tail = blockStyles[blockStyles.length - 1];
          tail.charEnd = Math.min(tail.charEnd, combinedText.length);
          if (tail.charEnd <= tail.charStart) {
            blockStyles.pop();
          } else {
            break;
          }
        }
        const offset = combinedText.length;
        combinedText += l.text;
        for (const s of l.segments) {
          blockSegments.push({
            ...s,
            charStart: offset + s.charStart,
            charEnd: offset + s.charEnd,
          });
        }
        for (const sp of l.styleSpans) {
          pushMergedStyleSpan(blockStyles, {
            bold: sp.bold,
            italic: sp.italic,
            charStart: offset + sp.charStart,
            charEnd: offset + sp.charEnd,
          });
        }
      } else {
        combinedText += " ";
        const offset = combinedText.length;
        combinedText += l.text;
        for (const s of l.segments) {
          blockSegments.push({
            ...s,
            charStart: offset + s.charStart,
            charEnd: offset + s.charEnd,
          });
        }
        for (const sp of l.styleSpans) {
          pushMergedStyleSpan(blockStyles, {
            bold: sp.bold,
            italic: sp.italic,
            charStart: offset + sp.charStart,
            charEnd: offset + sp.charEnd,
          });
        }
      }
    }

    const avgFontSize =
      draft.lines.reduce((s, l) => s + l.fontSize, 0) / draft.lines.length;
    const sizeRatio = Math.max(
      0.85,
      Math.min(1.85, avgFontSize / Math.max(1, bodyFontSize))
    );
    const isBoldBlock = draft.lines.every((l) => l.isBold);
    const isItalicBlock = draft.lines.every((l) => l.isItalic);
    const firstLine = draft.lines[0];
    const align = firstLine.align;
    const isShortBlock =
      combinedText.length <= 125 && draft.lines.length <= 3;
    const hasNoSentencePeriod = !/[.]$/.test(combinedText.trim());

    let role: PageBlockRole = "body";
    if (
      sizeRatio >= 1.15 ||
      (isShortBlock && isMostlyUppercaseHeading(combinedText))
    ) {
      role = "heading";
    } else if (
      (isBoldBlock && isShortBlock && hasNoSentencePeriod) ||
      (!isCenteredPage &&
        align === "center" &&
        combinedText.length <= 75 &&
        draft.lines.length <= 2 &&
        hasNoSentencePeriod)
    ) {
      role = "subheading";
    }

    const rawGapRatio =
      idx === 0
        ? 0
        : Math.max(
            0.28,
            Math.min(
              1.6,
              (draft.gapBefore - normalLineStep * 0.65) /
                Math.max(1, normalLineStep)
            )
          );

    return {
      id: `p${pageNumber}-b${idx}`,
      text: combinedText,
      role,
      align,
      indentRatio: role === "body" ? firstLine.indentRatio : 0,
      gapBeforeRatio: rawGapRatio,
      sizeRatio,
      isItalicBlock,
      segments: blockSegments,
      styleSpans: blockStyles,
    };
  });

  return {
    pageNumber,
    aspectRatio,
    hasStructuredText: blocks.length > 0,
    isFullBleedImage: false,
    blocks,
  };
}

function encodeCanvasToBlobUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(canvas.toDataURL("image/jpeg", 0.9));
        }
      },
      "image/webp",
      0.92
    );
  });
}

async function predecodeImageUrl(url: string): Promise<void> {
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    if (typeof img.decode === "function") {
      await img.decode();
    }
  } catch {
    // Ignore decode warning if detached
  }
}

export async function renderPdfPageBitmap(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  targetPixelWidth = 880
): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  try {
    const baseViewport = page.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const desiredWidth = Math.max(760, Math.min(1380, targetPixelWidth * dpr));
    const scale = desiredWidth / Math.max(1, baseViewport.width);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Could not create 2D canvas context for PDF page");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvas,
      viewport,
      background: "#ffffff",
    }).promise;

    const blobUrl = await encodeCanvasToBlobUrl(canvas);
    canvas.width = 0;
    canvas.height = 0;
    await predecodeImageUrl(blobUrl);

    return blobUrl;
  } finally {
    page.cleanup();
  }
}
