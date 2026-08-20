"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ImportResult {
  rowCount: number;
  warnings: number;
  playersMatched: string[];
  playersCreated: string[];
}

export default function CsvUploadForm() {
  const router = useRouter();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      const body = new FormData();
      body.append("file", file);

      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Import failed");
        return;
      }
      setResult(data);
      form.reset();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 480 }}
    >
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Import Trackman CSV</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        One pitch-by-pitch export covers everything for both hitters and pitchers. Players are matched by name
        automatically and linked for future uploads; unrecognized names get a new player record created.
      </p>
      <input type="file" name="file" accept=".csv" required />
      <button type="submit" disabled={busy} className="btn btn-sm" style={{ display: "block", marginTop: 10 }}>
        {busy ? "Uploading..." : "Upload CSV"}
      </button>

      {error && <p style={{ color: "var(--danger)", fontSize: 13, marginTop: 8 }}>{error}</p>}

      {result && (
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
        </div>
      )}
    </form>
  );
}
