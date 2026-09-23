"use client";

import { PitchingGameEntry } from "@/generated/prisma/client";
import { outsToInnings } from "@/lib/pitchingStats";
import { toDateInputValue } from "@/components/profile/shared";

/** Shared field set for both "Add outing" and editing an existing manually-entered one. */
export function PitchingGameEntryForm({
  action,
  initial,
  submitLabel,
  onCancel,
}: {
  action: (formData: FormData) => void;
  initial?: PitchingGameEntry;
  submitLabel: string;
  onCancel?: () => void;
}) {
  const ip = initial ? outsToInnings(initial.outsRecorded) : 0;
  const ipWhole = Math.floor(ip);
  const ipPartial = initial ? initial.outsRecorded % 3 : 0;

  return (
    <form action={action} className="form-grid" style={{ maxWidth: 480, marginTop: 14 }}>
      <label className="field">
        Opponent
        <input className="input" name="opponentLabel" defaultValue={initial?.opponentLabel} required />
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
      <label className="field">
        Appearances
        <input className="input" name="appearances" type="number" defaultValue={initial?.appearances ?? 1} min={1} />
      </label>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <label className="field">
          IP (whole innings)
          <input className="input" name="ipWhole" type="number" defaultValue={ipWhole} min={0} />
        </label>
        <label className="field">
          + outs (0, 1, or 2)
          <input className="input" name="ipPartial" type="number" defaultValue={ipPartial} min={0} max={2} />
        </label>
      </div>

      <p className="faint" style={{ fontSize: 12, marginTop: 4, marginBottom: -4 }}>
        Box score — WHIP and K/9, BB/9, H/9, K/BB are calculated automatically from these.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {(
          [
            ["hits", "Hits", initial?.hits],
            ["doublesAllowed", "2B", initial?.doublesAllowed],
            ["triplesAllowed", "3B", initial?.triplesAllowed],
            ["homeRunsAllowed", "HR", initial?.homeRunsAllowed],
            ["strikeouts", "K", initial?.strikeouts],
            ["walks", "BB", initial?.walks],
            ["hitBatters", "HBP", initial?.hitBatters],
            ["sacrificesAllowed", "SAC", initial?.sacrificesAllowed],
          ] as const
        ).map(([f, label, value]) => (
          <label className="field" key={f}>
            {label}
            <input className="input" name={f} type="number" defaultValue={value ?? 0} />
          </label>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 12, marginTop: -4 }}>
        SAC (sacrifices allowed) feeds into BAA below — a sacrifice isn&apos;t an official at-bat, so it&apos;s
        subtracted out of Batters Faced the same way it&apos;s subtracted from a hitter&apos;s own AVG. Leave it at 0
        if there wasn&apos;t one.
      </p>

      <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
        <label className="field" style={{ maxWidth: 120 }}>
          ER
          <input className="input" name="earnedRuns" type="number" min={0} defaultValue={initial?.earnedRuns ?? undefined} />
        </label>
        <p className="faint" style={{ fontSize: 12, marginBottom: 10 }}>
          Optional — enter earned runs to auto-calculate ERA. Leave blank if unknown.
        </p>
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "flex-end" }}>
        <label className="field" style={{ maxWidth: 120 }}>
          Batters Faced
          <input className="input" name="battersFaced" type="number" min={0} defaultValue={initial?.battersFaced ?? undefined} />
        </label>
        <p className="faint" style={{ fontSize: 12, marginBottom: 10 }}>
          Optional — enter it (with SAC above) to auto-calculate BAA and K-BB%. Leave blank if unknown.
        </p>
      </div>
      <p className="faint" style={{ fontSize: 12, marginTop: -8 }}>
        Zone%/Chase%/Whiff% aren&apos;t entered here — they&apos;re pulled in automatically from this pitcher&apos;s
        Trackman CSV data on this same date, if any has been uploaded.
      </p>

      <fieldset style={{ marginTop: 8, border: "none" }}>
        <legend style={{ marginBottom: 8 }}>
          <span className="checkbox-field">
            <input type="checkbox" name="ratesOverridden" defaultChecked={initial?.ratesOverridden ?? false} /> Override
            auto-calculated rate stats
          </span>
        </legend>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
          {(["era", "whip", "baa"] as const).map((f) => (
            <label className="field" key={f}>
              {f.toUpperCase()}
              <input className="input" name={f} type="number" step="0.001" defaultValue={initial?.[f] ?? undefined} />
            </label>
          ))}
          <label className="field">
            K-BB%
            <input
              className="input"
              name="kbbPct"
              type="number"
              step="0.1"
              min={0}
              max={100}
              defaultValue={initial?.kbbPct != null ? Math.round(initial.kbbPct * 1000) / 10 : undefined}
            />
          </label>
        </div>
        <p className="faint" style={{ fontSize: 12, marginTop: 6 }}>
          Leave unchecked to auto-calculate WHIP/ERA from the box score and BAA/K-BB% from Batters Faced (when
          given). K-BB% is entered as a percentage (e.g. 15 for 15%), not a decimal.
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
