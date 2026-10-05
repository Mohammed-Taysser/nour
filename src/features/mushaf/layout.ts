/**
 * Page geometry. Full lines of the 1421H print measure ~15.3–16.0 em in their
 * page font (measured at build time, see pages.max_line_em), so the font size
 * is chosen so a 16 em line spans the text block. Line height is 1/15 of the
 * text block height. On wide screens the page keeps print proportions and is
 * centered.
 */
export const LINES_PER_PAGE = 15;
const LINE_EM = 16;
/** Glyphs with marks need ~1.7 em of vertical room. */
const MIN_LINE_HEIGHT_EM = 1.75;
/** Height/width ratio of the printed text block. */
const PRINT_RATIO = 1.62;

export type PageGeometry = {
  /** Width of the text block. */
  width: number;
  lineHeight: number;
  fontSize: number;
  /** Space for the running header (surah · juz) and footer (page number). */
  headerHeight: number;
  footerHeight: number;
};

export function pageGeometry(screenWidth: number, screenHeight: number, maxLineEm: number): PageGeometry {
  const headerHeight = 34;
  const footerHeight = 30;
  const marginX = Math.max(14, screenWidth * 0.04);
  const availableHeight = screenHeight - headerHeight - footerHeight;

  // Keep print proportions on tablets and in landscape.
  const width = Math.min(screenWidth - marginX * 2, availableHeight / PRINT_RATIO * 1.15, 720);
  const lineHeight = availableHeight / LINES_PER_PAGE;
  const fontSize = Math.min(width / Math.max(LINE_EM, maxLineEm), lineHeight / MIN_LINE_HEIGHT_EM);
  return { width, lineHeight, fontSize, headerHeight, footerHeight };
}
