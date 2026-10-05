import { formatAyahs, type ShareOptions } from '../formatAyahs';

const base: ShareOptions = {
  surahNameAr: 'الفاتحة',
  surahNameSimple: 'Al-Fatihah',
  surahNumber: 1,
  includeReference: true,
  includeTranslation: false,
  includeTafsir: false,
  language: 'ar',
  labels: { tafsir: 'التفسير الميسّر', translation: 'Saheeh International' },
};

const ayahs = [
  { ayah: 2, text: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ', translation: '[All] praise is [due] to Allah', tafsir: 'الثناء على الله' },
  { ayah: 3, text: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ', translation: 'The Entirely Merciful', tafsir: 'الثناء على الله' },
];

describe('formatAyahs', () => {
  it('formats one ayah with an Arabic reference', () => {
    expect(formatAyahs(ayahs.slice(0, 1), base)).toBe('ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ ﴿٢﴾\n[سورة الفاتحة: ٢]');
  });

  it('formats a range with an English reference', () => {
    expect(formatAyahs(ayahs, { ...base, language: 'en' })).toBe(
      'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ ﴿٢﴾ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ﴿٣﴾\n[Al-Fatihah 1:2–3]',
    );
  });

  it('omits the reference when asked', () => {
    expect(formatAyahs(ayahs.slice(0, 1), { ...base, includeReference: false })).toBe(
      'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ ﴿٢﴾',
    );
  });

  it('appends numbered translations and a shared tafsir once', () => {
    const text = formatAyahs(ayahs, { ...base, includeTranslation: true, includeTafsir: true });
    expect(text).toContain('(2) [All] praise is [due] to Allah\n(3) The Entirely Merciful\n— Saheeh International');
    expect(text.match(/الثناء على الله/g)).toHaveLength(1);
  });
});
