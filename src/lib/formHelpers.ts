/** Shared FormData-parsing helpers for server actions (kept out of any "use server" file, since those may only export async actions). */

export function num(formData: FormData, key: string): number {
  const raw = formData.get(key);
  const n = Number(raw ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function optNum(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/** Reads a field entered as a whole-number percentage (e.g. "32" for 32%) and returns the 0-1 fraction the DB/rest of the app uses for rate stats. */
export function optPct(formData: FormData, key: string): number | null {
  const n = optNum(formData, key);
  return n === null ? null : n / 100;
}
