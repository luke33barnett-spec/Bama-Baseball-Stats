"use client";

import { FallStatEntry } from "@/generated/prisma/client";
import { toDateInputValue } from "@/components/profile/shared";

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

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
        {(["pa", "ab", "r", "h", "doubles", "triples", "hr", "rbi", "so", "sb", "cs", "po", "hbp", "sac", "bb"] as const).map((f) => (
          <label className="field" key={f}>
            {f.toUpperCase()}
            <input className="input" name={f} type="number" defaultValue={initial?.[f] ?? 0} />
          </label>
        ))}
      </div>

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
          Leave unchecked to auto-calculate AVG/OBP/SLG/OPS/K%/BB% from the counting stats above.
        </p>
      </fieldset>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {(
          [
            ["pitchesOutOfZone", "Pitches OOZ"],
            ["swingsOutOfZone", "Swings OOZ"],
            ["heartPitches", "Heart Pitches"],
            ["heartSwings", "Heart Swings"],
          ] as const
        ).map(([f, label]) => (
          <label className="field" key={f}>
            {label}
            <input className="input" name={f} type="number" defaultValue={initial?.[f] ?? undefined} />
          </label>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {(
          [
            ["chaseRate", "Chase Rate %"],
            ["movedOnRate", "Moved-On Rate %"],
            ["overallZonePct", "Zone %"],
            ["qualityAtBatPct", "Quality AB %"],
          ] as const
        ).map(([f, label]) => (
          <label className="field" key={f}>
            {label}
            <input
              className="input"
              name={f}
              type="number"
              step="0.1"
              min={0}
              max={100}
              defaultValue={initial?.[f] != null ? round1(initial[f] * 100) : undefined}
            />
          </label>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 12, marginTop: -4 }}>
        Enter these four as percentages (e.g. 32 for 32%), not decimals.
      </p>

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
