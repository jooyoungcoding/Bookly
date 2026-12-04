export {
  deleteBookHighlightFromDb,
  getBookHighlightFromDb,
  saveBookHighlightToDb,
} from "./highlightDb";
export {
  computePdfRectsForBlockSpan,
  extractSelectedTextFromBlocks,
  resolveDomSelectionToPageHighlight,
  type BlockPoint,
  type ResolvedPageSelection,
} from "./highlightGeometry";
export {
  HighlightTooltip,
  type HighlightTooltipProps,
} from "./HighlightTooltip";
export {
  evictCachedBookHighlight,
  useBookHighlight,
  type BookHighlightState,
  type UseBookHighlightOptions,
} from "./useBookHighlight";
