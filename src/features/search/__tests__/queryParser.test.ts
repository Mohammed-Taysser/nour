import { parseQuery, surahNameQuery } from '../queryParser';

describe('parseQuery', () => {
  it('parses ayah references in ASCII and Arabic digits', () => {
    expect(parseQuery('2:255')).toEqual({ kind: 'ayah', surah: 2, ayah: 255 });
    expect(parseQuery('٢:٢٥٥')).toEqual({ kind: 'ayah', surah: 2, ayah: 255 });
    expect(parseQuery(' 18 / 10 ')).toEqual({ kind: 'ayah', surah: 18, ayah: 10 });
  });

  it('parses juz, page and surah numbers', () => {
    expect(parseQuery('جزء 30')).toEqual({ kind: 'juz', juz: 30 });
    expect(parseQuery('الجزء ٣٠')).toEqual({ kind: 'juz', juz: 30 });
    expect(parseQuery('juz 1')).toEqual({ kind: 'juz', juz: 1 });
    expect(parseQuery('صفحة 50')).toEqual({ kind: 'page', page: 50 });
    expect(parseQuery('ص ٥٠')).toEqual({ kind: 'page', page: 50 });
    expect(parseQuery('page 604')).toEqual({ kind: 'page', page: 604 });
    expect(parseQuery('سورة 18')).toEqual({ kind: 'surah', surah: 18 });
    expect(parseQuery('Surah 36')).toEqual({ kind: 'surah', surah: 36 });
    expect(parseQuery('٣٦')).toEqual({ kind: 'number', value: 36 });
  });

  it('parses free text into normalized tokens', () => {
    expect(parseQuery('الْحَمْدُ لِلَّهِ')).toEqual({
      kind: 'text',
      tokens: ['الحمد', 'لله'],
      phrase: false,
      arabic: true,
    });
    expect(parseQuery('"رب العالمين"')).toMatchObject({ kind: 'text', phrase: true, tokens: ['رب', 'العالمين'] });
    expect(parseQuery('mercy')).toMatchObject({ kind: 'text', arabic: false, tokens: ['mercy'] });
  });

  it('returns empty for blank input', () => {
    expect(parseQuery('   ')).toEqual({ kind: 'empty' });
    expect(parseQuery('،')).toEqual({ kind: 'empty' });
  });
});

describe('surahNameQuery', () => {
  it('drops a leading "سورة" and normalizes', () => {
    expect(surahNameQuery('سورة البقرة')).toBe('البقره');
    expect(surahNameQuery('Surah Al-Kahf')).toBe('al kahf');
  });
});
