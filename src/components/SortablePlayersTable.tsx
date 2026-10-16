"use client";

import { useState } from "react";
import Link from "next/link";
import { Player } from "@/generated/prisma/client";
import { classifyByPosition } from "@/lib/playerRole";

type SortKey = "number" | "name" | "class" | "position";
type SortDir = "asc" | "desc";

/** Pitcher-only first, then hitter-only, then two-way/unclear last — same role split classifyByPosition already uses to decide which profile sections to show. */
function roleGroup(position: string | null): number {
  const { isHitter, isPitcher } = classifyByPosition(position);
  if (isPitcher && !isHitter) return 0;
  if (isHitter && !isPitcher) return 1;
  return 2;
}

function SortHeader({
  label,
  sortKeyName,
  activeKey,
  dir,
  onSort,
}: {
  label: string;
  sortKeyName: SortKey;
  activeKey: SortKey | null;
  dir: SortDir;
  onSort: (key: SortKey) => void;
}) {
  const active = activeKey === sortKeyName;
  return (
    <th onClick={() => onSort(sortKeyName)} style={{ cursor: "pointer", userSelect: "none", whiteSpace: "nowrap" }}>
      {label}
      {active ? (dir === "asc" ? " ▲" : " ▼") : ""}
    </th>
  );
}

export default function SortablePlayersTable({ players }: { players: Player[] }) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const sorted = [...players];
  if (sortKey) {
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "number":
          cmp = (a.jerseyNumber ?? Infinity) - (b.jerseyNumber ?? Infinity);
          break;
        case "name":
          cmp = `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`);
          break;
        case "class":
          cmp = (a.classYear ?? "").localeCompare(b.classYear ?? "");
          break;
        case "position":
          cmp = roleGroup(a.position) - roleGroup(b.position) || a.lastName.localeCompare(b.lastName);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }

  return (
    <table className="stats-table">
      <thead>
        <tr>
          <SortHeader label="#" sortKeyName="number" activeKey={sortKey} dir={sortDir} onSort={toggleSort} />
          <SortHeader label="Name" sortKeyName="name" activeKey={sortKey} dir={sortDir} onSort={toggleSort} />
          <SortHeader label="Class" sortKeyName="class" activeKey={sortKey} dir={sortDir} onSort={toggleSort} />
          <SortHeader label="Position" sortKeyName="position" activeKey={sortKey} dir={sortDir} onSort={toggleSort} />
          <th>Login ID</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {sorted.map((p) => (
          <tr key={p.id}>
            <td>{p.jerseyNumber ?? "-"}</td>
            <td>
              <Link href={`/admin/players/${p.id}`} style={{ color: "var(--crimson)", fontWeight: 600 }}>
                {p.firstName} {p.lastName}
              </Link>
            </td>
            <td>{p.classYear ?? "-"}</td>
            <td>{p.position ?? "-"}</td>
            <td className="muted">{p.loginIdentifier}</td>
            <td>
              <span className={`badge ${p.active ? "badge-active" : "badge-inactive"}`}>{p.active ? "Active" : "Inactive"}</span>
            </td>
          </tr>
        ))}
        {sorted.length === 0 && (
          <tr>
            <td colSpan={6} className="empty-cell">
              No players yet.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
