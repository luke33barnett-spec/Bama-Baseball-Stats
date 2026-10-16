import { GameReport } from "@/generated/prisma/client";
import { fmtDate } from "@/components/profile/shared";

/** Lists generated Post Game Report PDFs for one role (hitting or pitching) — kept separate per role so a two-way player's two report sets don't mix. Reports are auto-generated at CSV-upload time (src/lib/importTrackman.ts); there's no manual add/edit here. */
export function GameReportsSection({ title, reports }: { title: string; reports: Pick<GameReport, "id" | "sessionDate" | "opponentLabel" | "createdAt">[] }) {
  if (reports.length === 0) return null;

  return (
    <div className="card card-section">
      <h2>{title}</h2>
      <div className="table-wrap">
        <table className="stats-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Opponent</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.id}>
                <td>{fmtDate(r.sessionDate)}</td>
                <td>{r.opponentLabel ?? "Unknown"}</td>
                <td>
                  <a href={`/api/reports/${r.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                    View PDF
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
