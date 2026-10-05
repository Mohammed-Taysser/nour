import { hasArabic, normalizeArabic, toArabicDigits, toAsciiDigits, tokenizeArabic } from '../normalize';

describe('normalizeArabic', () => {
  it('treats every vocalized spelling of "الحمد لله" the same', () => {
    const forms = ['الحَمْدُ لله', 'الحمد لله', 'الْحَمْدُ لِلَّهِ', 'ٱلْحَمْدُ لِلَّهِ'];
    for (const f of forms) expect(normalizeArabic(f)).toBe('الحمد لله');
  });

  it('folds alef variants to bare alef', () => {
    expect(normalizeArabic('أإآٱ')).toBe('اااا');
    expect(normalizeArabic('ٱلرَّحْمَٰنِ')).toBe('الرحمن');
  });

  it('folds alef maqsura to ya and ta marbuta to ha', () => {
    expect(normalizeArabic('موسى')).toBe('موسي');
    expect(normalizeArabic('رحمة')).toBe('رحمه');
    expect(normalizeArabic('رحمه')).toBe('رحمه');
  });

  it('folds hamza on waw and ya', () => {
    expect(normalizeArabic('يُؤْمِنُونَ')).toBe('يومنون');
    expect(normalizeArabic('شَىْءٍ')).toBe('شيء');
    expect(normalizeArabic('الملائكة')).toBe('الملايكه');
    // Uthmani spelling: the dagger alef is dropped. Search indexes the modern
    // (imlaei) spelling separately, so "الملائكة" still finds these ayahs.
    expect(normalizeArabic('ٱلْمَلَٰٓئِكَةُ')).toBe('المليكه');
  });

  it('removes tatweel, Quranic marks, ayah markers and digits', () => {
    expect(normalizeArabic('يُجَـٰدِلُونَكَ')).toBe('يجدلونك');
    expect(normalizeArabic('عَلِيمٌ ۚ إِنَّ')).toBe('عليم ان');
    expect(normalizeArabic('الٓمٓ ١')).toBe('الم');
    expect(normalizeArabic('يَسْجُدُونَ ۩')).toBe('يسجدون');
  });

  it('keeps Latin words, lowercased and without accents', () => {
    expect(normalizeArabic('Al-Fātiĥah')).toBe('al fatihah');
  });

  it('returns an empty string for punctuation only', () => {
    expect(normalizeArabic(' ، . ! ')).toBe('');
    expect(tokenizeArabic('  ')).toEqual([]);
  });
});

describe('digits', () => {
  it('converts between Arabic-Indic and ASCII digits', () => {
    expect(toAsciiDigits('٢:٢٥٥')).toBe('2:255');
    expect(toAsciiDigits('۱۲')).toBe('12');
    expect(toArabicDigits(604)).toBe('٦٠٤');
  });
});

describe('hasArabic', () => {
  it('detects Arabic letters', () => {
    expect(hasArabic('mercy')).toBe(false);
    expect(hasArabic('رحمة')).toBe(true);
  });
});
