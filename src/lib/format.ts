import { fromDateKey, type DateKey } from './dates';

/** Arabic dates use Arabic-Indic digits; English uses the system default. */
const locale = (language: 'ar' | 'en') => (language === 'ar' ? 'ar-u-nu-arab' : 'en');

export function formatDate(key: DateKey, language: 'ar' | 'en'): string {
  return fromDateKey(key).toLocaleDateString(locale(language), { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Today's Hijri date (Umm al-Qura), or null where the calendar is unavailable. */
export function hijriToday(language: 'ar' | 'en'): string | null {
  try {
    const tag = language === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-arab' : 'en-u-ca-islamic-umalqura';
    const fmt = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric' });
    // Engines without the Islamic calendar silently fall back to Gregorian.
    if (!fmt.resolvedOptions().calendar.startsWith('islamic')) return null;
    return fmt.format(new Date());
  } catch {
    return null;
  }
}

/** 'HH:MM' as a localized clock time. */
export function formatTime(time: string, language: 'ar' | 'en'): string {
  const [h, m] = time.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString(locale(language), { hour: 'numeric', minute: '2-digit' });
}

/** A 0–1 ratio as a whole percentage. */
export function formatPercent(ratio: number, language: 'ar' | 'en'): string {
  return new Intl.NumberFormat(locale(language), { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
}
