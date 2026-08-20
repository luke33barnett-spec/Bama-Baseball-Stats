"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface CsvImportResult {
  type: "csv";
  rowCount: number;
  warnings: number;
  playersMatched: string[];
  playersCreated: string[];
  pitchersSkipped: string[];
}

interface PdfImportResult {
  type: "pdf";
  playerName: string;
  playerCreated: boolean;
  pitchTypesImported: number;
  note: string;
}

type ImportResult = CsvImportResult | PdfImportResult;

export default function CsvUploadForm() {
  const router = useRouter();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isPdf, setIsPdf] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) return;

    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const body = new FormData(form);
      body.set("file", file);

      const res = await fetch("/api/upload", { method: "POST", body });

      let data: unknown;
      try {
        data = await res.json();
      } catch {
        setError(
          res.ok
            ? "Server returned an unreadable response."
            : `Upload failed (HTTP ${res.status}). This often means the server timed out — try a smaller file, or check the Vercel function logs.`
        );
        return;
      }

      if (!res.ok) {
        const message = data && typeof data === "object" && "error" in data ? String((data as { error: unknown }).error) : "Import failed";
        setError(message);
        return;
      }

      setResult(data as ImportResult);
      form.reset();
      setIsPdf(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 480 }}
    >
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Import Trackman Data</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        A pitch-by-pitch CSV export covers everything for both hitters and pitchers (a name that only shows up
        pitching — e.g. a coach throwing BP — is skipped rather than added as a new player). A "Post Game Pitcher"
        PDF report also works — it has no pitch-location data (so no heat map from it, though the report itself
        stays viewable from the profile), but does fill in the pitching game log and pitch metrics.
      </p>
      <input
        type="file"
        name="file"
        accept=".csv,.pdf"
        required
        onChange={(e) => setIsPdf((e.target.files?.[0]?.name ?? "").toLowerCase().endsWith(".pdf"))}
      />

      {isPdf && (
        <div className="form-grid" style={{ marginTop: 12 }}>
          <label className="field">
            Opponent
            <input className="input" name="opponentLabel" placeholder="e.g. Vanderbilt" />
          </label>
          <label className="field">
            Game date (leave blank to use the date printed on the report)
            <input className="input" name="gameDate" type="date" />
          </label>
        </div>
      )}

      <button type="submit" disabled={busy} className="btn btn-sm" style={{ display: "block", marginTop: 10 }}>
        {busy ? "Uploading..." : "Upload File"}
      </button>

      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}

      {result?.type === "csv" && (
        <div style={{ fontSize: 13, marginTop: 12 }}>
          <p>
            Imported {result.rowCount} pitches{result.warnings ? ` (${result.warnings} skipped)` : ""}.
          </p>
          {result.playersMatched.length > 0 && <p>Matched: {result.playersMatched.join(", ")}</p>}
          {result.playersCreated.length > 0 && (
            <p>
              Created new players: {result.playersCreated.join(", ")} — set their jersey number and class year on
              the Players page.
            </p>
          )}
          {result.pitchersSkipped.length > 0 && (
            <p>
              Pitching data skipped (no matching player, not auto-created): {result.pitchersSkipped.join(", ")}.
            </p>
          )}
        </div>
      )}

      {result?.type === "pdf" && (
        <div style={{ fontSize: 13, marginTop: 12 }}>
          <p>
            Imported outing for {result.playerName}
            {result.playerCreated ? " (new player created)" : ""} — {result.pitchTypesImported} pitch type
            {result.pitchTypesImported === 1 ? "" : "s"}.
          </p>
          <p className="muted">{result.note}</p>
        </div>
      )}
    </form>
  );
}
