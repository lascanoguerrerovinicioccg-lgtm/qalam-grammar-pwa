import type { DiffToken } from '../types';

export function buildTokenDiff(userTokens: string[], targetTokens: string[]): DiffToken[] {
  const m = userTokens.length;
  const n = targetTokens.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (userTokens[i] === targetTokens[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const out: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (userTokens[i] === targetTokens[j]) {
      out.push({ text: targetTokens[j], type: 'ok' });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ text: userTokens[i], type: 'remove' });
      i++;
    } else {
      out.push({ text: targetTokens[j], type: 'add' });
      j++;
    }
  }
  while (i < m) {
    out.push({ text: userTokens[i++], type: 'remove' });
  }
  while (j < n) {
    out.push({ text: targetTokens[j++], type: 'add' });
  }
  return out;
}

export function levenshteinRatio(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = prev[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
      diag = temp;
    }
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}
