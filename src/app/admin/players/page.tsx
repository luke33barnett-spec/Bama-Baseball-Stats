import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { createPlayer } from "./actions";
import CsvUploadForm from "@/components/CsvUploadForm";
import ImportRosterButton from "@/components/ImportRosterButton";

export default async function PlayersPage() {
  const players = await prisma.player.findMany({
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  return (
    <div>
      <div className="page-header">
        <div className="eyebrow">Roster</div>
        <h1>Players</h1>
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
          <CsvUploadForm />
        </div>
      </div>
    </div>
  );
}
