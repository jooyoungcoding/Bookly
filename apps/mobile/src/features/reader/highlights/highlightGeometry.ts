import type {
  NormalizedRect,
  PageTextBlock,
} from "../types/reader.types";

export interface ResolvedPageSelection {
  pageNumber: number;
  startBlockIndex: number;
  startCharOffset: number;
  endBlockIndex: number;
  endCharOffset: number;
  selectedText: string;
  pdfRects: NormalizedRect[];
  anchorRect: {
    left: number;
    top: number;
    width: number;
    bottom: number;
  };
}

export interface BlockPoint {
  blockIndex: number;
  charOffset: number;
}

function getTextOffsetInsideElement(
  rootEl: HTMLElement,
  targetNode: Node,
  targetOffset: number
): number {
  let total = 0;

  if (targetNode === rootEl) {
    for (let i = 0; i < targetOffset && i < rootEl.childNodes.length; i += 1) {
      total += rootEl.childNodes[i].textContent?.length ?? 0;
    }
    return total;
  }

  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let current = walker.nextNode();
  while (current) {
    if (current === targetNode) {
      return total + targetOffset;
    }
    if (
      targetNode.nodeType === Node.ELEMENT_NODE &&
      targetNode.contains(current)
    ) {
      let childIdx = 0;
      let probe: Node | null = current;
      while (probe && probe.parentNode !== targetNode) {
        probe = probe.parentNode;
      }
      if (probe && probe.parentNode === targetNode) {
        childIdx = Array.prototype.indexOf.call(
          targetNode.childNodes,
          probe
        );
        if (childIdx >= targetOffset) {
          return total;
        }
      }
    }
    total += current.textContent?.length ?? 0;
    current = walker.nextNode();
  }

  return total;
}

function resolvePointInCustomPage(
  pageEl: HTMLElement,
  node: Node,
  offset: number,
  isEnd: boolean
): BlockPoint | null {
  const hostEl =
    node.nodeType === Node.ELEMENT_NODE
      ? (node as HTMLElement)
      : node.parentElement;
  if (!hostEl) return null;

  const blockEl = hostEl.closest<HTMLElement>("[data-block-index]");
  if (blockEl && pageEl.contains(blockEl)) {
    const blockIndex = Number(blockEl.dataset.blockIndex);
    if (!Number.isFinite(blockIndex)) return null;
    const charOffset = getTextOffsetInsideElement(blockEl, node, offset);
    return { blockIndex, charOffset };
  }

  const allBlockEls = Array.from(
    pageEl.querySelectorAll<HTMLElement>("[data-block-index]")
  );
  if (allBlockEls.length === 0) return null;

  if (!isEnd) {
    const first = allBlockEls[0];
    return {
      blockIndex: Number(first.dataset.blockIndex) || 0,
      charOffset: 0,
    };
  }

  const last = allBlockEls[allBlockEls.length - 1];
  return {
    blockIndex: Number(last.dataset.blockIndex) || 0,
    charOffset: last.textContent?.length ?? 0,
  };
}

export function computePdfRectsForBlockSpan(
  blocks: PageTextBlock[],
  startBlockIndex: number,
  startCharOffset: number,
  endBlockIndex: number,
  endCharOffset: number
): NormalizedRect[] {
  const rawSlices: NormalizedRect[] = [];

  const fromBlock = Math.max(0, startBlockIndex);
  const toBlock = Math.min(blocks.length - 1, endBlockIndex);

  for (let b = fromBlock; b <= toBlock; b += 1) {
    const block = blocks[b];
    if (!block || block.segments.length === 0) continue;

    const cStart = b === startBlockIndex ? Math.max(0, startCharOffset) : 0;
    const cEnd =
      b === endBlockIndex
        ? Math.min(block.text.length, endCharOffset)
        : block.text.length;

    if (cEnd <= cStart) continue;

    for (const seg of block.segments) {
      if (seg.charEnd <= cStart || seg.charStart >= cEnd) continue;

      const segLen = Math.max(1, seg.charEnd - seg.charStart);
      const startRatio = Math.max(
        0,
        Math.min(1, (cStart - seg.charStart) / segLen)
      );
      const endRatio = Math.max(
        startRatio,
        Math.min(1, (cEnd - seg.charStart) / segLen)
      );

      const left = seg.left + seg.width * startRatio;
      const width = Math.max(0.003, seg.width * (endRatio - startRatio));

      rawSlices.push({
        left,
        top: seg.top,
        width,
        height: seg.height,
      });
    }
  }

  if (rawSlices.length === 0) return [];

  const merged: NormalizedRect[] = [];
  for (const slice of rawSlices) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(slice.top - prev.top) <=
        Math.min(slice.height, prev.height) * 0.48 &&
      slice.left <= prev.left + prev.width + 0.045 &&
      slice.left + slice.width >= prev.left - 0.045
    ) {
      const minLeft = Math.min(prev.left, slice.left);
      const maxRight = Math.max(
        prev.left + prev.width,
        slice.left + slice.width
      );
      const minTop = Math.min(prev.top, slice.top);
      const maxBottom = Math.max(
        prev.top + prev.height,
        slice.top + slice.height
      );

      prev.left = minLeft;
      prev.top = minTop;
      prev.width = maxRight - minLeft;
      prev.height = maxBottom - minTop;
    } else {
      merged.push({ ...slice });
    }
  }

  return merged;
}

export function extractSelectedTextFromBlocks(
  blocks: PageTextBlock[],
  startBlockIndex: number,
  startCharOffset: number,
  endBlockIndex: number,
  endCharOffset: number
): string {
  const parts: string[] = [];
  const fromBlock = Math.max(0, startBlockIndex);
  const toBlock = Math.min(blocks.length - 1, endBlockIndex);

  for (let b = fromBlock; b <= toBlock; b += 1) {
    const block = blocks[b];
    if (!block) continue;
    const s = b === startBlockIndex ? Math.max(0, startCharOffset) : 0;
    const e =
      b === endBlockIndex
        ? Math.min(block.text.length, endCharOffset)
        : block.text.length;
    if (e > s) {
      parts.push(block.text.slice(s, e));
    }
  }

  return parts.join(" ").trim();
}

export function resolveDomSelectionToPageHighlight(
  selection: Selection,
  getBlocksForPage: (pageNumber: number) => PageTextBlock[] | null
): ResolvedPageSelection | null {
  if (selection.isCollapsed || selection.rangeCount === 0) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const rawText = selection.toString().trim();
  if (!rawText) return null;

  const startEl =
    range.startContainer.nodeType === Node.ELEMENT_NODE
      ? (range.startContainer as HTMLElement)
      : range.startContainer.parentElement;
  const endEl =
    range.endContainer.nodeType === Node.ELEMENT_NODE
      ? (range.endContainer as HTMLElement)
      : range.endContainer.parentElement;

  const startPageEl = startEl?.closest<HTMLElement>("[data-book-page]");
  const endPageEl = endEl?.closest<HTMLElement>("[data-book-page]");
  if (!startPageEl) return null;

  const pageEl = startPageEl;
  const pageNumber = Number(pageEl.dataset.bookPage);
  if (!Number.isFinite(pageNumber) || pageNumber < 1) return null;

  const blocks = getBlocksForPage(pageNumber);
  if (!blocks || blocks.length === 0) return null;

  const effectiveEndContainer =
    endPageEl === pageEl ? range.endContainer : pageEl;
  const effectiveEndOffset =
    endPageEl === pageEl ? range.endOffset : pageEl.childNodes.length;

  const p1 = resolvePointInCustomPage(
    pageEl,
    range.startContainer,
    range.startOffset,
    false
  );
  const p2 = resolvePointInCustomPage(
    pageEl,
    effectiveEndContainer,
    effectiveEndOffset,
    true
  );

  if (!p1 || !p2) return null;

  const isOrdered =
    p1.blockIndex < p2.blockIndex ||
    (p1.blockIndex === p2.blockIndex && p1.charOffset <= p2.charOffset);

  const startPoint = isOrdered ? p1 : p2;
  const endPoint = isOrdered ? p2 : p1;

  if (
    startPoint.blockIndex === endPoint.blockIndex &&
    startPoint.charOffset === endPoint.charOffset
  ) {
    return null;
  }

  const selectedText = extractSelectedTextFromBlocks(
    blocks,
    startPoint.blockIndex,
    startPoint.charOffset,
    endPoint.blockIndex,
    endPoint.charOffset
  );
  if (!selectedText) return null;

  const pdfRects = computePdfRectsForBlockSpan(
    blocks,
    startPoint.blockIndex,
    startPoint.charOffset,
    endPoint.blockIndex,
    endPoint.charOffset
  );

  const clientRects = range.getClientRects();
  const firstLineRect =
    clientRects.length > 0 ? clientRects[0] : range.getBoundingClientRect();
  const bounding = range.getBoundingClientRect();

  return {
    pageNumber,
    startBlockIndex: startPoint.blockIndex,
    startCharOffset: startPoint.charOffset,
    endBlockIndex: endPoint.blockIndex,
    endCharOffset: endPoint.charOffset,
    selectedText,
    pdfRects,
    anchorRect: {
      left: bounding.left,
      top: firstLineRect.top || bounding.top,
      width: bounding.width || firstLineRect.width,
      bottom: bounding.bottom,
    },
  };
}
