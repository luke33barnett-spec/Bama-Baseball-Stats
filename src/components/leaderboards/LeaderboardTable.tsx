"use client";

import { useState } from "react";
import Link from "next/link";
import { LeaderboardColumn, LeaderboardRow } from "@/lib/leaderboards";

type SortDir = "asc" | "desc";

/** Unqualified rows (null sortValue) always sink to the bottom, in both sort directions — clicking a header toggles the order of the qualifying players instead of shuffling placeholders to the top. */
function compareCells(a: LeaderboardRow, b: LeaderboardRow, key: string, dir: SortDir): number {
  const av = a.cells[key]?.sortValue ?? null;
  const bv = b.cells[key]?.sortValue ?? null;
  if (av === null && bv === null) return 0;
  if (av === null) return 1;
  if (bv === null) return -1;
  return dir === "asc" ? av - bv : bv - av;
}

function SortHeader({
  label,
  sortKeyName,
  activeKey,
  dir,
  onSort,
  className,
}: {
  label: string;
  sortKeyName: string;
  activeKey: string | null;
  dir: SortDir;
  onSort: (key: string) => void;
  className?: string;
}) {
  const active = activeKey === sortKeyName;
  return (
    <th onClick={() => onSort(sortKeyName)} className={className} style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}>
      {label}
      {active ? (dir === "asc" ? " ▲" : " ▼") : ""}
    </th>
  );
}

export default function LeaderboardTable({
  columns,
  rows,
  nameHrefBase,
}: {
  columns: LeaderboardColumn[];
  rows: LeaderboardRow[];
  nameHrefBase: string;
}) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const sorted = [...rows];
  if (sortKey === "name") {
    sorted.sort((a, b) => (sortDir === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)));
  } else if (sortKey) {
    sorted.sort((a, b) => compareCells(a, b, sortKey, sortDir));
  }

  return (
    <div className="table-wrap">
      <table className="stats-table leaderboard-table">
        <thead>
          <tr>
            <SortHeader
              label="Name"
              sortKeyName="name"
              activeKey={sortKey}
              dir={sortDir}
              onSort={toggleSort}
              className="leaderboard-sticky-col"
            />
            {columns.map((c) => (
              <SortHeader key={c.key} label={c.label} sortKeyName={c.key} activeKey={sortKey} dir={sortDir} onSort={toggleSort} />
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={row.id}>
              <td className="leaderboard-sticky-col">
                <Link href={`${nameHrefBase}/${row.id}`} style={{ color: "var(--crimson)", fontWeight: 600 }}>
                  {row.name}
                </Link>
              </td>
              {columns.map((c) => (
                <td key={c.key}>{row.cells[c.key]?.display ?? "-"}</td>
              ))}
            </tr>
          ))}
          {sorted.length === 0 && (
            <tr>
              <td colSpan={columns.length + 1} className="empty-cell">
                No data yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
