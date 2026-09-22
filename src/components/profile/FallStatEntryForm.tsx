"use client";

import { FallStatEntry } from "@/generated/prisma/client";
import { toDateInputValue } from "@/components/profile/shared";

/** Shared field set for both "Add scrimmage entry" and editing an existing one. */
export function FallStatEntryForm({
  action,
  initial,
  submitLabel,
  onCancel,
}: {
  action: (formData: FormData) => void;
  initial?: FallStatEntry;
  submitLabel: string;
  onCancel?: () => void;
}) {
  return (
    <form action={action} className="form-grid" style={{ maxWidth: 480, marginTop: 14 }}>
      <label className="field">
        Scrimmage
        <input className="input" name="scrimmageLabel" defaultValue={initial?.scrimmageLabel} required />
      </label>
      <label className="field">
        Date
        <input
          className="input"
          name="gameDate"
          type="date"
          defaultValue={initial ? toDateInputValue(initial.gameDate) : undefined}
          required
        />
      </label>
      <label className="field">
        Entered by
        <input className="input" name="enteredBy" defaultValue={initial?.enteredBy ?? undefined} />
      </label>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8 }}>
        {(
          [
            "pa",
            "ab",
            "r",
            "h",
            "doubles",
            "triples",
            "hr",
            "rbi",
            "bb",
            "so",
            "sb",
            "cs",
            "po",
            "hbp",
            "sac",
            "ex",
            "exOpp",
          ] as const
        ).map((f) => (
          <label className="field" key={f}>
            {f === "exOpp" ? "EX OPP" : f.toUpperCase()}
            <input className="input" name={f} type="number" defaultValue={initial?.[f] ?? 0} />
          </label>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {(
          [
            ["pitchesOutOfZone", "Pitches OOZ"],
            ["swingsOutOfZone", "Swings OOZ"],
            ["heartPitches", "Heart Pitches"],
            ["heartSwings", "Heart Swings"],
            ["totalPitches", "Total Pitches"],
            ["poorDecisions", "Poor Decisions"],
            ["qualityAbs", "QAB"],
          ] as const
        ).map(([f, label]) => (
          <label className="field" key={f}>
            {label}
            <input className="input" name={f} type="number" defaultValue={initial?.[f] ?? undefined} />
          </label>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 12, marginTop: -4 }}>
        Chase Rate, Moved On %, Overall Zone %, and QAB% are auto-calculated from these counts, same as AVG/OPS/etc.
      </p>

      <fieldset style={{ marginTop: 8, border: "none" }}>
        <legend style={{ marginBottom: 8 }}>
          <span className="checkbox-field">
            <input type="checkbox" name="ratesOverridden" defaultChecked={initial?.ratesOverridden ?? false} /> Override
            auto-calculated rate stats
          </span>
        </legend>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          {(["avg", "obp", "slg", "ops", "kPct", "bbPct"] as const).map((f) => (
            <label className="field" key={f}>
              {f === "kPct" ? "K%" : f === "bbPct" ? "BB%" : f.toUpperCase()}
              <input className="input" name={f} type="number" step="0.001" defaultValue={initial?.[f] ?? undefined} />
            </label>
          ))}
        </div>
        <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
          Leave unchecked to auto-calculate AVG/OBP/SLG/OPS/K%/BB% from the counting stats above. EX%/Chase
          Rate/Moved-On %/Overall Zone %/QAB% are always auto-calculated from the counts above and can&apos;t be
          overridden.
        </p>
      </fieldset>

      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button type="submit" className="btn btn-primary" style={{ alignSelf: "start" }}>
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn btn-sm" style={{ alignSelf: "start" }}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
