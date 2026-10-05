/**
 * Decides which displayed words of an ayah match the query, using the
 * normalized `text_search` of each word. The displayed text itself is never
 * altered; callers only style the matching words.
 */

/**
 * Letter skeleton without alef, waw, ya and hamza, where Uthmani and modern
 * spelling differ (الصلوة / الصلاة both become "لصله").
 */
export function skeleton(token: string): string {
  return token.replace(/[اويء]/g, '');
}

function wordMatches(word: string, token: string): boolean {
  if (!word) return false;
  if (word.includes(token)) return true;
  const ws = skeleton(word);
  const ts = skeleton(token);
  return ts.length >= 2 && ws.includes(ts);
}

/** Returns the indexes of `words` (normalized) that match any query token. */
export function matchingWordIndexes(words: string[], tokens: string[]): Set<number> {
  const hits = new Set<number>();
  words.forEach((word, i) => {
    if (tokens.some((t) => wordMatches(word, t))) hits.add(i);
  });
  return hits;
}
