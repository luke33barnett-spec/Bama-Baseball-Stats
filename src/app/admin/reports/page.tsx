import { prisma } from "@/lib/prisma";
import { fmtDate } from "@/components/profile/shared";

interface DateGroup {
  sessionDate: Date;
  dateKey: string;
  hitting: number;
  pitching: number;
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
        <p className="subtitle">Export every hitter and pitcher report for one session as a single PDF, ready to print.</p>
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
                <th></th>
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
                    <a href={`/api/reports/export/${g.dateKey}`} className="btn btn-sm btn-primary">
                      Export All (PDF)
                    </a>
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
