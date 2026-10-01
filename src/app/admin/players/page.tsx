import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createPlayer } from "./actions";
import CsvUploadForm from "@/components/CsvUploadForm";
import ImportRosterButton from "@/components/ImportRosterButton";
import RosterCleanupPanel from "@/components/RosterCleanupPanel";
import DeleteUploadButton from "@/components/DeleteUploadButton";
import { ROSTER_2026 } from "@/lib/roster2026";

const DATA_TYPE_LABEL: Record<string, string> = {
  trackman_csv: "Trackman CSV",
  pitcher_report_pdf: "PDF report",
};

export default async function PlayersPage() {
  const players = await prisma.player.findMany({
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const rosterKeys = new Set(ROSTER_2026.map((e) => `${e.firstName.toLowerCase()}|${e.lastName.toLowerCase()}`));
  const playersNotOnRoster = players
    .filter((p) => !rosterKeys.has(`${p.firstName.toLowerCase()}|${p.lastName.toLowerCase()}`))
    .map((p) => ({ id: p.id, firstName: p.firstName, lastName: p.lastName, jerseyNumber: p.jerseyNumber }));

  const uploads = await prisma.importBatch.findMany({
    orderBy: { uploadedAt: "desc" },
    take: 30,
    include: {
      pitchingGameEntries: { select: { player: { select: { firstName: true, lastName: true } } }, take: 1 },
    },
  });

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Roster</div>
        <h1>Players</h1>
        <p className="subtitle">
          <Link href="/admin/players/bulk-entry" style={{ color: "var(--crimson)", fontWeight: 600 }}>
            Sync hitters from Google Sheet
          </Link>
          {" · "}
          <Link href="/admin/players/bulk-entry/pitching" style={{ color: "var(--crimson)", fontWeight: 600 }}>
            + Bulk scrimmage entry (pitching)
          </Link>
        </p>
      </div>

      <div className="card card-section">
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Name</th>
                <th>Class</th>
                <th>Position</th>
                <th>Login ID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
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
                    <span className={`badge ${p.active ? "badge-active" : "badge-inactive"}`}>
                      {p.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
              {players.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No players yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-section">
        <h2>Add Player</h2>
        <form action={createPlayer} className="form-grid" style={{ maxWidth: 400 }}>
          <label className="field">
            First name
            <input className="input" name="firstName" required />
          </label>
          <label className="field">
            Last name
            <input className="input" name="lastName" required />
          </label>
          <label className="field">
            Jersey number
            <input className="input" name="jerseyNumber" type="number" />
          </label>
          <label className="field">
            Class year
            <input className="input" name="classYear" placeholder="Fr / So / Jr / Sr" />
          </label>
          <label className="field">
            Position
            <input className="input" name="position" />
          </label>
          <button type="submit" className="btn btn-primary" style={{ marginTop: 4, alignSelf: "start" }}>
            Add player
          </button>
        </form>
      </div>

      <div className="card card-section">
        <h2>Import Data</h2>
        <div style={{ display: "grid", gap: 16 }}>
          <ImportRosterButton />
          <RosterCleanupPanel players={playersNotOnRoster} />
          <CsvUploadForm />
        </div>
      </div>

      <div className="card card-section">
        <h2>Recent Uploads</h2>
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
          Deleting an upload removes the stats it created (for a PDF report, that&apos;s the whole game log entry
          — useful for a duplicate re-upload).
        </p>
        <div className="table-wrap">
          <table className="stats-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Type</th>
                <th>Uploaded</th>
                <th>Player</th>
                <th>Rows</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {uploads.map((u) => (
                <tr key={u.id}>
                  <td>{u.sourceFilename}</td>
                  <td>{DATA_TYPE_LABEL[u.dataType] ?? u.dataType}</td>
                  <td>{u.uploadedAt.toLocaleString()}</td>
                  <td>
                    {u.pitchingGameEntries[0]
                      ? `${u.pitchingGameEntries[0].player.firstName} ${u.pitchingGameEntries[0].player.lastName}`
                      : "-"}
                  </td>
                  <td>{u.rowCount}</td>
                  <td>
                    <DeleteUploadButton batchId={u.id} label={u.sourceFilename} />
                  </td>
                </tr>
              ))}
              {uploads.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-cell">
                    No uploads yet.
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
