import { Product } from './product.model';

/** Normalizes text: lowercase, no accents, trimmed */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')  // strips accents: cásaca → casaca
    .trim();
}

/** Levenshtein distance: how many single-letter edits between two words */
function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[m][n];
}

/** A query word matches a text word if:
 *  - it's contained in it, OR
 *  - it's 1 typo away from the full word (4+ letters), OR
 *  - it's 1 typo away from the word's prefix of the same length (3+ letters)
 *    → rescues phonetic typos like "dri"→"dry", "gim"→"gym" */
function wordMatches(queryWord: string, textWord: string): boolean {
  if (textWord.includes(queryWord)) return true;

  if (queryWord.length >= 4) {
    if (editDistance(queryWord, textWord) <= 1) return true;
  }

  if (queryWord.length >= 3 && textWord.length >= queryWord.length) {
    const prefix = textWord.slice(0, queryWord.length);
    if (editDistance(queryWord, prefix) <= 1) return true;
  }

  return false;
}

/** True when EVERY word of the query matches somewhere in the text, in any
 *  order, ignoring case and accents (with the same small typo tolerance as
 *  the catalog search). An empty query matches everything. */
export function matchesQuery(text: string, query: string): boolean {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return true;

  const haystack = normalize(text);
  const textWords = haystack.split(/\s+/);
  return normalizedQuery.split(/\s+/).every(qw =>
    haystack.includes(qw) || textWords.some(tw => wordMatches(qw, tw))
  );
}

/** Business rule: every query word must match somewhere in the product's
 *  name, description or category (any order) */
export function searchProducts(products: Product[], query: string): Product[] {
  if (!normalize(query)) return products;
  return products.filter(product =>
    matchesQuery(`${product.name} ${product.description} ${product.category}`, query)
  );
}
