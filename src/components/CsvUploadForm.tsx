"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CsvUploadForm({
  playerId,
  dataType,
  label,
}: {
  playerId: string;
  dataType: "pitch_rates" | "exit_data" | "bat_tracking" | "pitch_events";
  label: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement;
    const file = fileInput.files?.[0];
    if (!file) return;

    setBusy(true);
    setStatus(null);
    try {
      const body = new FormData();
      body.append("playerId", playerId);
      body.append("dataType", dataType);
      body.append("file", file);

      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setStatus(`Error: ${data.error}`);
        return;
      }
      setStatus(`Imported ${data.rowCount} rows${data.warnings ? ` (${data.warnings} skipped)` : ""}.`);
      form.reset();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ border: "1px solid #ddd", padding: 12, borderRadius: 6 }}>
      <p style={{ fontWeight: 600, marginTop: 0 }}>{label}</p>
      <input type="file" name="file" accept=".csv" required />
      <button type="submit" disabled={busy} style={{ display: "block", marginTop: 8, padding: 6 }}>
        {busy ? "Uploading..." : "Upload CSV"}
      </button>
      {status && <p style={{ fontSize: 12, marginTop: 8 }}>{status}</p>}
    </form>
  );
}
