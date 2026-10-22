import { prisma } from "@/lib/prisma";
import { fmtDate } from "@/components/profile/shared";

interface DateGroup {
  sessionDate: Date;
  dateKey: string;
  hitting: number;
  pitching: number;
}

function ExportLink({
  dateKey,
  role,
  label,
  enabled,
}: {
  dateKey: string;
  role: "hitting" | "pitching" | null;
  label: string;
  enabled: boolean;
}) {
  if (!enabled) {
    return (
      <span className="btn btn-sm" style={{ opacity: 0.4, pointerEvents: "none" }}>
        {label}
      </span>
    );
  }
  const href = role ? `/api/reports/export/${dateKey}?role=${role}` : `/api/reports/export/${dateKey}`;
  return (
    <a href={href} className="btn btn-sm btn-primary">
      {label}
    </a>
  );
}

export default async function ReportsPage() {
  const reports = await prisma.gameReport.findMany({
    select: { sessionDate: true, role: true, playerId: true, createdAt: true },
  });

  // A re-uploaded session creates another GameReport row for the same
  // player+date+role (its own ImportBatch) — keep only the newest per
  // player+date+role, the same dedupe the export route itself does, so
  // what's shown here matches what "Export All" actually produces.
  const latestPerPlayerRole = new Map<string, (typeof reports)[number]>();
  for (const r of reports) {
    const dateKey = r.sessionDate.toISOString().slice(0, 10);
    const key = `${dateKey}-${r.playerId}-${r.role}`;
    const existing = latestPerPlayerRole.get(key);
    if (!existing || r.createdAt > existing.createdAt) latestPerPlayerRole.set(key, r);
  }

  const byDate = new Map<string, DateGroup>();
  for (const r of latestPerPlayerRole.values()) {
    const dateKey = r.sessionDate.toISOString().slice(0, 10);
    if (!byDate.has(dateKey)) {
      byDate.set(dateKey, { sessionDate: r.sessionDate, dateKey, hitting: 0, pitching: 0 });
    }
    const group = byDate.get(dateKey)!;
    if (r.role === "hitting") group.hitting++;
    else group.pitching++;
  }

  const dateGroups = [...byDate.values()].sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Post Game Reports</div>
        <h1>Reports</h1>
        <p className="subtitle">Export a session&apos;s reports — hitters, pitchers, or both — merged into one PDF, ready to print.</p>
      </div>

      <div className="card card-section">
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Hitting</th>
                <th>Pitching</th>
                <th>Total</th>
                <th>Export</th>
              </tr>
            </thead>
            <tbody>
              {dateGroups.map((g) => (
                <tr key={g.dateKey}>
                  <td>{fmtDate(g.sessionDate)}</td>
                  <td>{g.hitting}</td>
                  <td>{g.pitching}</td>
                  <td>{g.hitting + g.pitching}</td>
                  <td>
                    <div style={{ display: "flex", gap: 6 }}>
                      <ExportLink dateKey={g.dateKey} role="hitting" label="Hitters" enabled={g.hitting > 0} />
                      <ExportLink dateKey={g.dateKey} role="pitching" label="Pitchers" enabled={g.pitching > 0} />
                      <ExportLink dateKey={g.dateKey} role={null} label="Both" enabled />
                    </div>
                  </td>
                </tr>
              ))}
              {dateGroups.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-cell">
                    No reports yet — these are generated automatically when a Trackman CSV is uploaded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
