/**
 * Route params arrive as untrusted strings (deep links, typed URLs). These
 * helpers turn them into ids, or null when they are not valid.
 */

/** A positive whole number such as "255", or null ("abc", "0", "1.5", ""). */
export function toPositiveInt(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
