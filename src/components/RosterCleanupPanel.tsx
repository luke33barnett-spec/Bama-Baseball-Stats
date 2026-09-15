"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { deletePlayers } from "@/app/admin/players/actions";

export interface OffRosterPlayer {
  id: string;
  firstName: string;
  lastName: string;
  jerseyNumber: number | null;
}

/** Review-and-remove panel for players left behind by deleted CSV uploads — see deletePlayers' doc comment. */
export default function RosterCleanupPanel({ players }: { players: OffRosterPlayer[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (players.length === 0) return null;

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleDelete() {
    startTransition(async () => {
      await deletePlayers([...selected]);
      setSelected(new Set());
      setConfirming(false);
      router.refresh();
    });
  }

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 480 }}>
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Players not on this roster</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Not matched by name to the current roster list — likely last season&apos;s players left behind after
        deleting their old CSV uploads (deleting an upload removes its stats, but not the player it auto-created
        along the way), or other stragglers. Review before removing — deleting a player takes all of their stats
        with it, permanently.
      </p>
      <div style={{ display: "grid", gap: 4, marginBottom: 10 }}>
        {players.map((p) => (
          <label key={p.id} className="checkbox-field" style={{ fontSize: 13 }}>
            <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
            {p.firstName} {p.lastName}
            {p.jerseyNumber !== null ? ` (#${p.jerseyNumber})` : ""} —{" "}
            <Link href={`/admin/players/${p.id}`} style={{ color: "var(--crimson)" }} target="_blank">
              view
            </Link>
          </label>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => setSelected(new Set(players.map((p) => p.id)))} className="btn btn-sm">
          Select all
        </button>
        {!confirming ? (
          <button
            type="button"
            disabled={selected.size === 0}
            onClick={() => setConfirming(true)}
            className="btn btn-sm"
            style={{ color: "var(--danger)" }}
          >
            Remove selected ({selected.size})
          </button>
        ) : (
          <>
            <span style={{ fontSize: 13 }}>
              Delete {selected.size} player{selected.size === 1 ? "" : "s"} and all their stats?
            </span>
            <button
              type="button"
              disabled={pending}
              onClick={handleDelete}
              className="btn btn-sm"
              style={{ background: "var(--danger)", color: "white", border: "none" }}
            >
              {pending ? "Removing..." : "Yes, remove"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="btn btn-sm">
              Cancel
            </button>
          </>
        )}
      </div>
    </div>
  );
}
