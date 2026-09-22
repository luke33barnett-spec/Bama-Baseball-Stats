"use client";

import { useState, useTransition } from "react";
import { PitchingGameEntry } from "@/generated/prisma/client";
import { updatePitchingGameEntry, deletePitchingGameEntry } from "@/app/admin/players/[id]/actions";
import { fmt, fmtPct, fmtDate, SimpleTable } from "@/components/profile/shared";
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";
import { PitchingGameEntryForm } from "@/components/profile/PitchingGameEntryForm";
import { outsToInnings } from "@/lib/pitchingStats";

function fmtIP(outs: number): string {
  return outsToInnings(outs).toFixed(1);
}

function per9(count: number, outs: number): number | null {
  return outs > 0 ? Math.round(((count * 9) / (outs / 3)) * 100) / 100 : null;
}

export function PitchingGameEntryRow({
  playerId,
  entry,
  editable,
}: {
  playerId: string;
  entry: PitchingGameEntry;
  editable: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();

  // PDF-imported outings aren't editable/deletable here — they come and go
  // with the upload they belong to.
  const canModify = editable && entry.importBatchId === null;
  const updateEntry = updatePitchingGameEntry.bind(null, playerId, entry.id);

  return (
    <CollapsibleGroup
      label={`${fmtDate(entry.gameDate)} - ${entry.opponentLabel}`}
      open={open}
      onToggle={() => setOpen((o) => !o)}
      actions={
        canModify && mode === "view" ? (
          <>
            <button
              type="button"
              onClick={() => {
                setMode("edit");
                setOpen(true);
              }}
              className="btn btn-sm"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("delete");
                setOpen(true);
              }}
              className="btn btn-sm"
              style={{ color: "var(--danger)" }}
            >
              Delete
            </button>
          </>
        ) : undefined
      }
    >
      {mode === "delete" ? (
        <div style={{ border: "1px solid var(--danger)", borderRadius: "var(--radius)", padding: 12, maxWidth: 420 }}>
          <p style={{ marginBottom: 12 }}>
            Delete the {fmtDate(entry.gameDate)} outing against <strong>{entry.opponentLabel}</strong>? This can&apos;t be
            undone.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              disabled={pending}
              onClick={() => startTransition(() => deletePitchingGameEntry(playerId, entry.id))}
              className="btn btn-sm"
              style={{ background: "var(--danger)", color: "white", border: "none" }}
            >
              {pending ? "Deleting..." : "Yes, delete"}
            </button>
            <button onClick={() => setMode("view")} disabled={pending} className="btn btn-sm">
              Cancel
            </button>
          </div>
        </div>
      ) : mode === "edit" ? (
        <PitchingGameEntryForm
          action={(formData) =>
            startTransition(async () => {
              await updateEntry(formData);
              setMode("view");
            })
          }
          initial={entry}
          submitLabel={pending ? "Saving..." : "Save changes"}
          onCancel={() => setMode("view")}
        />
      ) : (
        <>
          <SimpleTable
            rows={[entry]}
            columns={[
              ["appearances", "App", (r) => String(r.appearances)],
              ["outsRecorded", "IP", (r) => fmtIP(r.outsRecorded)],
              ["hits", "H", (r) => String(r.hits)],
              ["singles", "1B", (r) => String(r.hits - r.doublesAllowed - r.triplesAllowed - r.homeRunsAllowed)],
              ["doublesAllowed", "2B", (r) => String(r.doublesAllowed)],
              ["triplesAllowed", "3B", (r) => String(r.triplesAllowed)],
              ["homeRunsAllowed", "HR", (r) => String(r.homeRunsAllowed)],
              ["walks", "BB", (r) => String(r.walks)],
              ["strikeouts", "K", (r) => String(r.strikeouts)],
              ["hitBatters", "HBP", (r) => String(r.hitBatters)],
              ["runs", "R", (r) => String(r.runs)],
              ["earnedRuns", "ER", (r) => String(r.earnedRuns)],
              ["whip", "WHIP", (r) => fmt(r.whip, 2)],
              ["k9", "K/9", (r) => fmt(per9(r.strikeouts, r.outsRecorded), 2)],
              ["bb9", "BB/9", (r) => fmt(per9(r.walks, r.outsRecorded), 2)],
              ["h9", "H/9", (r) => fmt(per9(r.hits, r.outsRecorded), 2)],
              ["kbbRatio", "K/BB", (r) => (r.walks > 0 ? fmt(r.strikeouts / r.walks, 2) : "-")],
              ["era", "ERA", (r) => fmt(r.era, 2)],
              ["baa", "BAA", (r) => fmt(r.baa)],
              ["kbbPct", "K-BB%", (r) => fmtPct(r.kbbPct)],
              ["zonePct", "Zone%", (r) => fmtPct(r.zonePct)],
              ["chasePct", "Chase%", (r) => fmtPct(r.chasePct)],
              ["whiffPct", "Whiff%", (r) => fmtPct(r.whiffPct)],
            ]}
          />
          {entry.importBatchId && (
            <p style={{ marginTop: 8 }}>
              <a href={`/api/pdf-reports/${entry.importBatchId}`} target="_blank" rel="noopener noreferrer">
                View PDF
              </a>
            </p>
          )}
        </>
      )}
    </CollapsibleGroup>
  );
}
