/**
 * Builds FTS5 MATCH expressions for the `ayah_fts` table (columns: imlaei,
 * uthmani, en). Tokens are already normalized, so they only contain letters;
 * they are still quoted so FTS5 never interprets them as operators.
 */

const quote = (token: string) => `"${token.replace(/"/g, '""')}"`;

const columns = (arabic: boolean) => (arabic ? '{imlaei uthmani}' : 'en');

/** Exact word sequence, the last word may be a prefix: "الحمد لله"* */
export function phraseMatch(tokens: string[], arabic: boolean): string {
  return `${columns(arabic)} : ${quote(tokens.join(' '))}*`;
}

/** All words present in any order, each as a prefix. */
export function allWordsMatch(tokens: string[], arabic: boolean): string {
  return `${columns(arabic)} : (${tokens.map((t) => `${quote(t)}*`).join(' AND ')})`;
}
