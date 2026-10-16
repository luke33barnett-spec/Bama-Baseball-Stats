export function fmtPct(n: number | null): string {
  return n === null ? "-" : `${Math.round(n * 100)}%`;
}

export function fmtNum(n: number | null, digits = 1): string {
  return n === null ? "-" : n.toFixed(digits);
}
