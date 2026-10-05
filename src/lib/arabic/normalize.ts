/**
 * Arabic normalization for search.
 *
 * Used by BOTH the data build (scripts/data/build.ts) to fill the derived
 * `text_search*` columns and by the app to normalize user queries, so the two
 * always agree. It is never applied to text that is displayed: the canonical
 * Quran text is stored and rendered untouched.
 *
 * Keep this module dependency-free (it runs in Node and React Native).
 * Use \u escapes for every Arabic code point so the rules stay readable.
 */

/**
 * Harakat, shadda, sukun, hamza above/below marks, superscript (dagger) alef,
 * Quranic annotation marks, small high letters, extended marks and tatweel.
 */
const DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۨ-ۭ࣓-ࣿـ]/g;

/** Ayah end, rub el hizb and sajdah signs, plus any digits. */
const MARKERS_AND_DIGITS = /[۝۞۩٠-٩۰-۹0-9]/g;

/** Alef with madda, hamza above, hamza below, wasla, wavy hamza variants. */
const ALEF_VARIANTS = /[آأإٱٲٳ]/g;
/** Alef maqsura and Farsi yeh. */
const ALEF_MAQSURA = /[ىی]/g;
const TA_MARBUTA = /ة/g;
const WAW_HAMZA = /ؤ/g;
const YA_HAMZA = /ئ/g;
/** Keheh (Persian kaf). */
const KEHEH = /ک/g;
const NBSP = / /g;

/** Anything that is not an Arabic letter, a Latin letter or whitespace. */
const NON_WORD = /[^ء-يa-z\s]/g;

/** Latin combining accents left over after NFKD decomposition. */
const LATIN_ACCENTS = /[̀-ͯ]/g;

/**
 * Normalizes Arabic (or mixed) text into a space-separated search form.
 *
 * NFKD first: it splits hamza carriers into letter + hamza mark, folds Arabic
 * presentation forms back to base letters and separates Latin accents, all of
 * which the steps below then drop or fold.
 */
export function normalizeArabic(input: string): string {
  return input
    .normalize('NFKD')
    .replace(LATIN_ACCENTS, '')
    .toLowerCase()
    .replace(NBSP, ' ')
    .replace(DIACRITICS, '')
    .replace(MARKERS_AND_DIGITS, ' ')
    .replace(ALEF_VARIANTS, 'ا')
    .replace(ALEF_MAQSURA, 'ي')
    .replace(TA_MARBUTA, 'ه')
    .replace(WAW_HAMZA, 'و')
    .replace(YA_HAMZA, 'ي')
    .replace(KEHEH, 'ك')
    .replace(NON_WORD, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalized, non-empty tokens. */
export function tokenizeArabic(input: string): string[] {
  const normalized = normalizeArabic(input);
  return normalized ? normalized.split(' ') : [];
}

const EASTERN_DIGITS = /[٠-٩۰-۹]/g;

/** Converts Arabic-Indic and Persian digits to ASCII digits. */
export function toAsciiDigits(input: string): string {
  return input.replace(EASTERN_DIGITS, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/** Formats a number with Arabic-Indic digits. */
export function toArabicDigits(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => String.fromCharCode(0x0660 + Number(d)));
}

/** Whether the text contains any Arabic letter. */
export function hasArabic(input: string): boolean {
  return /[؀-ۿ]/.test(input);
}
