"use client";

import { useState, useTransition } from "react";
import { FallStatEntry } from "@/generated/prisma/client";
import { updateFallStatEntry, deleteFallStatEntry } from "@/app/admin/players/[id]/actions";
import { fmt, fmtDate, fmtPct, SimpleTable } from "@/components/profile/shared";

const HAS_PLATE_DISCIPLINE = (entry: FallStatEntry) =>
  entry.pitchesOutOfZone !== null ||
  entry.swingsOutOfZone !== null ||
  entry.chaseRate !== null ||
  entry.heartPitches !== null ||
  entry.heartSwings !== null ||
  entry.movedOnRate !== null ||
  entry.totalPitches !== null ||
  entry.poorDecisions !== null ||
  entry.overallZonePct !== null ||
  entry.qualityAbs !== null ||
  entry.qualityAtBatPct !== null;
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";
import { FallStatEntryForm } from "@/components/profile/FallStatEntryForm";

export function FallStatEntryRow({ playerId, entry, editable }: { playerId: string; entry: FallStatEntry; editable: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [pending, startTransition] = useTransition();

  const updateEntry = updateFallStatEntry.bind(null, playerId, entry.id);

  return (
    <CollapsibleGroup
      label={`${fmtDate(entry.gameDate)} - ${entry.scrimmageLabel}`}
      open={open}
      onToggle={() => setOpen((o) => !o)}
      actions={
        editable && mode === "view" ? (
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
            Delete the {fmtDate(entry.gameDate)} entry against <strong>{entry.scrimmageLabel}</strong>? This can&apos;t be
            undone.
          </p>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              disabled={pending}
              onClick={() => startTransition(() => deleteFallStatEntry(playerId, entry.id))}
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
        <FallStatEntryForm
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
              ["pa", "PA", (r) => String(r.pa)],
              ["ab", "AB", (r) => String(r.ab)],
              ["r", "R", (r) => String(r.r)],
              ["h", "H", (r) => String(r.h)],
              ["doubles", "2B", (r) => String(r.doubles)],
              ["triples", "3B", (r) => String(r.triples)],
              ["hr", "HR", (r) => String(r.hr)],
              ["rbi", "RBI", (r) => String(r.rbi)],
              ["bb", "BB", (r) => String(r.bb)],
              ["so", "SO", (r) => String(r.so)],
              ["sb", "SB", (r) => String(r.sb)],
              ["cs", "CS", (r) => String(r.cs)],
              ["po", "PO", (r) => String(r.po)],
              ["hbp", "HBP", (r) => String(r.hbp)],
              ["sac", "SAC", (r) => String(r.sac)],
              ["ex", "EX", (r) => String(r.ex)],
              ["exOpp", "EX OPP", (r) => String(r.exOpp)],
              ["exPct", "EX%", (r) => fmtPct(r.exPct)],
              ["avg", "AVG", (r) => fmt(r.avg)],
              ["obp", "OBP", (r) => fmt(r.obp)],
              ["slg", "SLG", (r) => fmt(r.slg)],
              ["ops", "OPS", (r) => fmt(r.ops)],
              ["kPct", "K%", (r) => fmtPct(r.kPct)],
              ["bbPct", "BB%", (r) => fmtPct(r.bbPct)],
            ]}
          />
          {HAS_PLATE_DISCIPLINE(entry) && (
            <div style={{ marginTop: 10 }}>
              <SimpleTable
                rows={[entry]}
                columns={[
                  ["pitchesOutOfZone", "Pitches OOZ", (r) => (r.pitchesOutOfZone !== null ? String(r.pitchesOutOfZone) : "-")],
                  ["swingsOutOfZone", "Swings OOZ", (r) => (r.swingsOutOfZone !== null ? String(r.swingsOutOfZone) : "-")],
                  ["chaseRate", "Chase Rate", (r) => fmtPct(r.chaseRate)],
                  ["heartPitches", "Heart Pitches", (r) => (r.heartPitches !== null ? String(r.heartPitches) : "-")],
                  ["heartSwings", "Heart Swings", (r) => (r.heartSwings !== null ? String(r.heartSwings) : "-")],
                  ["movedOnRate", "Moved-On Rate", (r) => fmtPct(r.movedOnRate)],
                  ["totalPitches", "Total Pitches", (r) => (r.totalPitches !== null ? String(r.totalPitches) : "-")],
                  ["poorDecisions", "Poor Decisions", (r) => (r.poorDecisions !== null ? String(r.poorDecisions) : "-")],
                  ["overallZonePct", "Overall Zone", (r) => fmtPct(r.overallZonePct)],
                  ["pa", "PA", (r) => String(r.pa)],
                  ["qualityAbs", "QAB", (r) => (r.qualityAbs !== null ? String(r.qualityAbs) : "-")],
                  ["qualityAtBatPct", "QAB%", (r) => fmtPct(r.qualityAtBatPct)],
                ]}
              />
            </div>
          )}
        </>
      )}
    </CollapsibleGroup>
  );
}
