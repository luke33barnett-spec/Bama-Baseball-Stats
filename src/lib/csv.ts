/** Minimal CSV parser: handles quoted fields (with embedded commas/quotes) and CRLF/LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
      continue;
    }

    if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f.length > 0) || row.length > 1) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.length > 0 && !(r.length === 1 && r[0].trim() === ""));
}

export function parseCsvRecords(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  return rows.slice(1).map((row) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = (row[idx] ?? "").trim();
    });
    return record;
  });
}

/**
 * Normalizes a Trackman "Date" column value to a zero-padded "YYYY-MM-DD"
 * key that sorts chronologically as a plain string. Trackman's own export
 * format isn't guaranteed to be one thing — real exports seen from this
 * team have shown up as both ISO "YYYY-MM-DD" and US "M/D/YYYY" — and the
 * two aren't interchangeable for sorting: "9/5/2026" vs. "10/3/2026" as raw
 * strings orders October before September. Returns null for anything that
 * doesn't match either shape rather than guessing.
 */
function toSortableDateKey(raw: string | undefined): string | null {
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  return null;
}

/**
 * Earliest date in a Trackman CSV's "Date" column, as a sortable
 * "YYYY-MM-DD" key — used to sort files into chronological order before a
 * batch import, since report generation isn't retroactive (a report's
 * "season to date" numbers are computed once, from whatever's in the
 * database at that moment, so an earlier session imported *after* a later
 * one would leave that later report's season numbers permanently missing
 * it). Pure string parsing, safe to call from the browser — this is how the
 * batch upload form sorts files before uploading, without duplicating or
 * drifting from the server's own row parsing.
 */
export function peekCsvDate(text: string): string | null {
  const records = parseCsvRecords(text);
  let earliest: string | null = null;
  for (const r of records) {
    const key = toSortableDateKey(r["date"]);
    if (!key) continue;
    if (earliest === null || key < earliest) earliest = key;
  }
  return earliest;
}
