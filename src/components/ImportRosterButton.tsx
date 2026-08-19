"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { importRoster2026 } from "@/app/admin/players/actions";

export default function ImportRosterButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);

  async function handleClick() {
    setBusy(true);
    try {
      const res = await importRoster2026();
      setResult(res);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ border: "1px solid #ddd", padding: 16, borderRadius: 6, maxWidth: 480 }}>
      <p style={{ fontWeight: 600, marginTop: 0 }}>Import 2026 Roster</p>
      <p style={{ fontSize: 13, color: "#666" }}>
        Hitters only, from rolltide.com. Matches existing players by last name (so anyone already created from a
        Trackman upload gets filled in rather than duplicated) and creates the rest. Safe to run more than once.
      </p>
      <button onClick={handleClick} disabled={busy} style={{ padding: 6 }}>
        {busy ? "Importing..." : "Import Roster"}
      </button>
      {result && (
        <p style={{ fontSize: 13, marginTop: 8 }}>
          {result.created} player{result.created === 1 ? "" : "s"} created, {result.updated} updated.
        </p>
      )}
    </div>
  );
}
