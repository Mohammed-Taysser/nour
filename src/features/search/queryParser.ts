import { hasArabic, toAsciiDigits, tokenizeArabic } from '@/lib/arabic/normalize';

export type ParsedQuery =
  | { kind: 'empty' }
  /** "2:255", "٢:٢٥٥", "2/255" */
  | { kind: 'ayah'; surah: number; ayah: number }
  /** "سورة 18", "surah 18" */
  | { kind: 'surah'; surah: number }
  /** "جزء 30", "الجزء ٣٠", "juz 30" */
  | { kind: 'juz'; juz: number }
  /** "صفحة 50", "ص ٥٠", "page 50" */
  | { kind: 'page'; page: number }
  /** A bare number: could be a surah, a page or a juz. */
  | { kind: 'number'; value: number }
  /** Free text. `phrase` when the user wrapped it in quotes. */
  | { kind: 'text'; tokens: string[]; phrase: boolean; arabic: boolean };

const AYAH_REF = /^(\d{1,3})\s*[:：/.\-]\s*(\d{1,3})$/;
const JUZ = /^(?:(?:ال)?جزء|juz'?|para)\s*(\d{1,2})$/i;
const PAGE = /^(?:(?:ال)?صفح[ةه]|ص|page|p\.?)\s*(\d{1,3})$/i;
const SURAH_NUMBER = /^(?:سور[ةه]|surah?|surat)\s*(\d{1,3})$/i;
const QUOTED = /^["«“'](.+)["»”']$/;
/** Leading "سورة"/"surah" before a name, ignored for name matching. */
const SURAH_PREFIX = /^(?:سور[ةه]|surah?|surat)\s+/i;

export function parseQuery(input: string): ParsedQuery {
  const q = toAsciiDigits(input).trim();
  if (!q) return { kind: 'empty' };

  let m = AYAH_REF.exec(q);
  if (m) return { kind: 'ayah', surah: Number(m[1]), ayah: Number(m[2]) };
  if ((m = JUZ.exec(q))) return { kind: 'juz', juz: Number(m[1]) };
  if ((m = PAGE.exec(q))) return { kind: 'page', page: Number(m[1]) };
  if ((m = SURAH_NUMBER.exec(q))) return { kind: 'surah', surah: Number(m[1]) };
  if (/^\d{1,3}$/.test(q)) return { kind: 'number', value: Number(q) };

  const quoted = QUOTED.exec(q);
  const text = quoted ? quoted[1] : q;
  const tokens = tokenizeArabic(text);
  if (tokens.length === 0) return { kind: 'empty' };
  return { kind: 'text', tokens, phrase: Boolean(quoted), arabic: hasArabic(text) };
}

/** The text to match against surah names (without a leading "سورة"). */
export function surahNameQuery(input: string): string {
  return tokenizeArabic(input.trim().replace(SURAH_PREFIX, '')).join(' ');
}
