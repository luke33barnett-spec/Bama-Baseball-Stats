"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface SyncResult {
  matched: string[];
  createdPlayers: string[];
  unmatchedQab: string[];
  errors: { row: string; message: string }[];
}

export default function SheetSyncForm() {
  const router = useRouter();
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const totalsInput = form.elements.namedItem("totalsFile") as HTMLInputElement;
    if (!totalsInput.files?.[0]) return;

    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const body = new FormData(form);
      const res = await fetch("/api/admin/sheet-sync", { method: "POST", body });

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        setError(res.ok ? "Server returned an unreadable response." : `Sync failed (HTTP ${res.status}).`);
        return;
      }

      if (!res.ok) {
        const message = data && typeof data === "object" && "error" in data ? String((data as { error: unknown }).error) : "Sync failed";
        setError(message);
        return;
      }

      setResult(data as SyncResult);
      form.reset();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 520 }}
    >
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Sync hitters from Google Sheet</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Exports from the hitter stats Google Sheet, as CSV. For each hitter on the Totals sheet, this replaces all of
        their existing Fall Stats entries with one entry holding the sheet&apos;s season-to-date line — matching how
        the sheet is now the source of truth for hitters. Use this for the initial backfill, or anytime as a manual
        fallback if the live sync (triggered automatically when the sheet is edited) hasn&apos;t run.
      </p>

      <div className="form-grid">
        <label className="field">
          Totals sheet CSV (required)
          <input type="file" name="totalsFile" accept=".csv" required />
        </label>
        <label className="field">
          QAB sheet CSV (optional — fills in Plate Discipline)
          <input type="file" name="qabFile" accept=".csv" />
        </label>
      </div>

      <button type="submit" disabled={busy} className="btn btn-sm" style={{ display: "block", marginTop: 10 }}>
        {busy ? "Syncing..." : "Sync"}
      </button>

      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}

      {result && (
        <div style={{ fontSize: 13, marginTop: 12 }}>
          <p>Synced {result.matched.length} hitter{result.matched.length === 1 ? "" : "s"}.</p>
          {result.createdPlayers.length > 0 && <p>Created new players: {result.createdPlayers.join(", ")}</p>}
          {result.unmatchedQab.length > 0 && (
            <p style={{ color: "var(--danger)" }}>
              Couldn&apos;t match on the QAB sheet (skipped): {result.unmatchedQab.join(", ")}
            </p>
          )}
          {result.errors.length > 0 && (
            <p style={{ color: "var(--danger)" }}>
              Errors: {result.errors.map((e) => `${e.row} (${e.message})`).join(", ")}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
