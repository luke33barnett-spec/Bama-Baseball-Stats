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
    <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 480 }}>
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Import 2026 Roster</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Full roster (hitters and pitchers), from rolltide.com. Matches existing players by last name (so anyone
        already created from a Trackman upload gets filled in rather than duplicated) and creates the rest. Safe to
        run more than once.
      </p>
      <button onClick={handleClick} disabled={busy} className="btn btn-sm">
        {busy ? "Importing..." : "Import Roster"}
      </button>
      {result && (
        <p style={{ fontSize: 13, marginTop: 10 }}>
          {result.created} player{result.created === 1 ? "" : "s"} created, {result.updated} updated.
        </p>
      )}
    </div>
  );
}
