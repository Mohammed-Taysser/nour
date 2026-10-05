import { normalizeArabic } from '@/lib/arabic/normalize';

import { matchingWordIndexes } from '../highlight';

const words = (s: string) => s.split(' ').map(normalizeArabic);

describe('matchingWordIndexes', () => {
  it('matches Uthmani words against a modern-spelling query', () => {
    const ayah = words('وَيُقِيمُونَ ٱلصَّلَوٰةَ وَمِمَّا رَزَقْنَٰهُمْ');
    expect([...matchingWordIndexes(ayah, ['الصلاه'])]).toEqual([1]);
  });

  it('matches words with attached prefixes and suffixes', () => {
    const ayah = words('بِرَحْمَتِهِۦ مَن يَشَآءُ');
    expect([...matchingWordIndexes(ayah, ['رحمت'])]).toEqual([0]);
  });
});
