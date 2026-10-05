import { toArabicDigits } from '@/lib/arabic/normalize';

export type ShareAyah = { ayah: number; text: string; translation?: string; tafsir?: string };

export type ShareOptions = {
  surahNameAr: string;
  surahNameSimple: string;
  surahNumber: number;
  includeReference: boolean;
  includeTranslation: boolean;
  includeTafsir: boolean;
  /** UI language decides the reference style. */
  language: 'ar' | 'en';
  labels: { tafsir: string; translation: string };
};

/**
 * Text for copying/sharing ayahs. Uses the canonical Uthmani text exactly as
 * stored; each ayah is followed by its number in ornate parentheses ﴿٢٥٥﴾.
 *
 *   ٱللَّهُ لَآ إِلَـٰهَ إِلَّا هُوَ … ﴿٢٥٥﴾
 *   [سورة البقرة: ٢٥٥]
 */
export function formatAyahs(ayahs: ShareAyah[], o: ShareOptions): string {
  if (ayahs.length === 0) return '';
  const body = ayahs.map((a) => `${a.text} ﴿${toArabicDigits(a.ayah)}﴾`).join(' ');
  const parts = [body];

  if (o.includeReference) parts.push(reference(ayahs, o));

  if (o.includeTranslation && ayahs.some((a) => a.translation)) {
    const lines = ayahs.map((a) => (ayahs.length > 1 ? `(${a.ayah}) ${a.translation ?? ''}` : (a.translation ?? '')));
    parts.push(`\n${lines.join('\n')}\n— ${o.labels.translation}`);
  }

  if (o.includeTafsir && ayahs.some((a) => a.tafsir)) {
    // Grouped ayahs share one tafsir text; print it once.
    const unique = [...new Set(ayahs.map((a) => a.tafsir).filter(Boolean))];
    parts.push(`\n${o.labels.tafsir}:\n${unique.join('\n\n')}`);
  }
  return parts.join('\n');
}

function range(ayahs: ShareAyah[], arabic: boolean) {
  const fmt = (n: number) => (arabic ? toArabicDigits(n) : String(n));
  const first = ayahs[0].ayah;
  const last = ayahs[ayahs.length - 1].ayah;
  return first === last ? fmt(first) : `${fmt(first)}–${fmt(last)}`;
}

export function reference(ayahs: ShareAyah[], o: Pick<ShareOptions, 'surahNameAr' | 'surahNameSimple' | 'surahNumber' | 'language'>) {
  return o.language === 'ar'
    ? `[سورة ${o.surahNameAr}: ${range(ayahs, true)}]`
    : `[${o.surahNameSimple} ${o.surahNumber}:${range(ayahs, false)}]`;
}
