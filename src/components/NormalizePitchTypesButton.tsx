"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { normalizePitchTypeCasing } from "@/app/admin/players/actions";

export default function NormalizePitchTypesButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ renamed: number } | null>(null);

  async function handleClick() {
    setBusy(true);
    try {
      const res = await normalizePitchTypeCasing();
      setResult(res);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 480 }}>
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Fix Pitch Type Casing</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        One-time cleanup for pitch types imported before this was fixed at the source — e.g. "Changeup" and
        "ChangeUp" showing up as two separate chips on a heat map. New uploads no longer need this; safe to run
        more than once.
      </p>
      <button onClick={handleClick} disabled={busy} className="btn btn-sm">
        {busy ? "Fixing..." : "Fix Pitch Types"}
      </button>
      {result && (
        <p style={{ fontSize: 13, marginTop: 10 }}>
          {result.renamed === 0 ? "Nothing to fix — already consistent." : `${result.renamed} row(s) renamed.`}
        </p>
      )}
    </div>
  );
}
