export {
  getBookHighlightFromDb,
  saveBookHighlightToDb,
  deleteBookHighlightFromDb,
} from "./highlightDb";
export {
  computePdfRectsForBlockSpan,
  resolveDomSelectionToPageHighlight,
  type ResolvedPageSelection,
} from "./highlightGeometry";
export {
  HighlightTooltip,
  type HighlightTooltipProps,
} from "./HighlightTooltip";
export {
  useBookHighlight,
  evictCachedBookHighlight,
  type UseBookHighlightOptions,
  type BookHighlightState,
} from "./useBookHighlight";
