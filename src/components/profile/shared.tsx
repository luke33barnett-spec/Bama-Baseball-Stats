/** Normalizes Trackman's "Left"/"Right" (or "L"/"R") to a single letter for filtering. */
export function normalizeHand(raw: string | null | undefined): "L" | "R" | null {
  if (!raw) return null;
  const c = raw.trim().toUpperCase();
  if (c.startsWith("L")) return "L";
  if (c.startsWith("R")) return "R";
  return null;
}

export function fmt(n: number | null | undefined, digits = 3): string {
  if (n === null || n === undefined) return "-";
  return n.toFixed(digits);
}

/** Formats a 0-1 fraction as a whole-number percentage, e.g. 0.325 -> "33%". */
export function fmtPct(n: number | null | undefined): string {
  if (n === null || n === undefined) return "-";
  return `${Math.round(n * 100)}%`;
}

/**
 * Every date field this app stores (sessionDate, gameDate) is a calendar
 * date parsed from a date-only string ("2026-09-25" from a Trackman CSV, or
 * a <input type="date">'s "yyyy-mm-dd") — which JS parses as UTC midnight,
 * not local midnight (see toDateInputValue's comment for the same
 * convention). Formatting with the browser's local timezone would shift
 * that back a day for anyone west of UTC (including Alabama) — pinning the
 * display to UTC is what keeps the date on screen matching the date in the
 * source file/form.
 */
export function fmtDate(d: Date): string {
  return new Date(d).toLocaleDateString(undefined, { timeZone: "UTC" });
}

/** yyyy-mm-dd for a <input type="date"> defaultValue, read back with UTC getters to match how gameDate was parsed from that same input format (new Date("yyyy-mm-dd") is UTC midnight). */
export function toDateInputValue(d: Date): string {
  const date = new Date(d);
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Groups rows by a key, preserving first-seen order — used to fold multiple rows (e.g. one per pitch type) into a single outing. */
export function groupBy<T>(rows: T[], key: (row: T) => string): T[][] {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(row);
  }
  return [...map.values()];
}

export function SimpleTable<T extends { id: string }>({
  rows,
  columns,
}: {
  rows: T[];
  columns: [keyof T | string, string, (row: T) => string][];
}) {
  return (
    <div className="table-wrap">
      <table className="stats-table">
        <thead>
          <tr>
            {columns.map(([key, label]) => (
              <th key={String(key)}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              {columns.map(([key, , render]) => (
                <td key={String(key)}>{render(row)}</td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className="empty-cell">
                No data uploaded yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function ProfileNotesForm({ action, initial }: { action: (formData: FormData) => Promise<void>; initial: string }) {
  return (
    <form action={action} className="form-grid" style={{ maxWidth: 480 }}>
      <textarea className="input" name="notes" defaultValue={initial} rows={4} />
      <button type="submit" className="btn btn-primary" style={{ width: 120 }}>
        Save
      </button>
    </form>
  );
}
