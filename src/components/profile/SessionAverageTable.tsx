"use client";

import { useState } from "react";
import { CollapsibleGroup } from "@/components/profile/CollapsibleGroup";
import { SimpleTable } from "@/components/profile/shared";

export interface SessionAvgColumn<T> {
  key: string;
  label: string;
  value: (row: T) => number | null;
  format: (n: number | null) => string;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/**
 * Season-average summary (with per-session include/exclude checkboxes) shown above a list of
 * individual Trackman-CSV sessions. Each "group" is the row(s) for one session — usually a
 * single row, but Pitch Metrics has one row per pitch type per session, in which case
 * `bucketKey` buckets the average by that (e.g. by pitch type) instead of averaging
 * everything from every session into one row.
 */
export function SessionAverageTable<T extends { id: string }>({
  groups,
  groupId,
  groupLabel,
  bucketKey,
  bucketColumnLabel,
  columns,
}: {
  groups: T[][];
  groupId: (group: T[]) => string;
  groupLabel: (group: T[]) => string;
  /** When a session has multiple rows (e.g. one per pitch type), buckets the average by this key instead of blending them; also becomes the leading identifying column in each session's row detail. */
  bucketKey?: (row: T) => string;
  bucketColumnLabel?: string;
  columns: SessionAvgColumn<T>[];
}) {
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const includedGroups = groups.filter((g) => !excluded.has(groupId(g)));
  const includedRows = includedGroups.flat();

  const buckets = new Map<string, T[]>();
  for (const row of includedRows) {
    const key = bucketKey ? bucketKey(row) : "__all__";
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(row);
  }

  const toggle = (id: string) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      {groups.length === 0 ? (
        <p className="muted">No entries yet.</p>
      ) : (
        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="stats-table">
            <thead>
              <tr>
                <th colSpan={2}>{bucketColumnLabel ?? ""}</th>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {buckets.size === 0 && (
                <tr className="totals-row">
                  <td colSpan={2 + columns.length}>Season average (0 of {groups.length} sessions included)</td>
                </tr>
              )}
              {[...buckets.entries()].map(([bucket, rows]) => (
                <tr className="totals-row" key={bucket}>
                  <td colSpan={2}>
                    {bucketKey ? bucket : `Season average (${includedGroups.length} of ${groups.length} sessions)`}
                  </td>
                  {columns.map((c) => (
                    <td key={c.key}>{c.format(mean(rows.map((r) => c.value(r)).filter((v): v is number => v !== null)))}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {groups.map((group) => {
        const id = groupId(group);
        return (
          <CollapsibleGroup
            key={id}
            label={groupLabel(group)}
            actions={
              <label className="checkbox-field" style={{ fontSize: 12 }}>
                <input type="checkbox" checked={!excluded.has(id)} onChange={() => toggle(id)} /> Include
              </label>
            }
          >
            <SimpleTable
              rows={group}
              columns={([] as [string, string, (row: T) => string][])
                .concat(bucketKey ? [[bucketColumnLabel ?? "Group", bucketColumnLabel ?? "Group", bucketKey]] : [])
                .concat(columns.map((c) => [c.key, c.label, (r: T) => c.format(c.value(r))]))}
            />
          </CollapsibleGroup>
        );
      })}
    </>
  );
}
