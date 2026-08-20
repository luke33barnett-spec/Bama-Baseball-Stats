"use client";

import { useState, useTransition } from "react";
import { deleteImportBatch } from "@/app/admin/players/actions";

export default function DeleteUploadButton({ batchId, label }: { batchId: string; label: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button onClick={() => setConfirming(true)} className="btn btn-danger btn-sm">
        Delete
      </button>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: 12 }}>
        Delete <strong>{label}</strong> and the stats it created?
      </span>
      <button
        disabled={pending}
        onClick={() => startTransition(() => deleteImportBatch(batchId))}
        className="btn btn-sm"
        style={{ background: "var(--danger)", color: "white", border: "none" }}
      >
        {pending ? "Deleting..." : "Yes, delete"}
      </button>
      <button onClick={() => setConfirming(false)} disabled={pending} className="btn btn-sm">
        Cancel
      </button>
    </div>
  );
}
