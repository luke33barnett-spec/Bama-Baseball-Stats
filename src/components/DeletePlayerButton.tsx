"use client";

import { useState, useTransition } from "react";
import { deletePlayer } from "@/app/admin/players/actions";

export default function DeletePlayerButton({ playerId, playerName }: { playerId: string; playerName: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button onClick={() => setConfirming(true)} className="btn btn-danger btn-sm">
        Delete Player
      </button>
    );
  }

  return (
    <div style={{ border: "1px solid var(--danger)", borderRadius: "var(--radius)", padding: 14, maxWidth: 420 }}>
      <p style={{ marginBottom: 12 }}>
        Permanently delete <strong>{playerName}</strong> and all their stats, CSV data, and profiles? This can&apos;t
        be undone.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          disabled={pending}
          onClick={() => startTransition(() => deletePlayer(playerId))}
          className="btn btn-sm"
          style={{ background: "var(--danger)", color: "white", border: "none" }}
        >
          {pending ? "Deleting..." : "Yes, delete"}
        </button>
        <button onClick={() => setConfirming(false)} disabled={pending} className="btn btn-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}
