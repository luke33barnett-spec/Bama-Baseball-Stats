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
      <h1>Players</h1>

      <table style={{ borderCollapse: "collapse", width: "100%", marginBottom: 32 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid #ccc" }}>
            <th style={{ padding: 8 }}>#</th>
            <th style={{ padding: 8 }}>Name</th>
            <th style={{ padding: 8 }}>Class</th>
            <th style={{ padding: 8 }}>Position</th>
            <th style={{ padding: 8 }}>Login ID</th>
            <th style={{ padding: 8 }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.id} style={{ borderBottom: "1px solid #eee" }}>
              <td style={{ padding: 8 }}>{p.jerseyNumber ?? "-"}</td>
              <td style={{ padding: 8 }}>
                <Link href={`/admin/players/${p.id}`}>
                  {p.firstName} {p.lastName}
                </Link>
              </td>
              <td style={{ padding: 8 }}>{p.classYear ?? "-"}</td>
              <td style={{ padding: 8 }}>{p.position ?? "-"}</td>
              <td style={{ padding: 8 }}>{p.loginIdentifier}</td>
              <td style={{ padding: 8 }}>{p.active ? "Active" : "Inactive"}</td>
            </tr>
          ))}
          {players.length === 0 && (
            <tr>
              <td colSpan={6} style={{ padding: 8, color: "#666" }}>
                No players yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <h2>Add Player</h2>
      <form action={createPlayer} style={{ display: "grid", gap: 8, maxWidth: 400 }}>
        <label>
          First name
          <input name="firstName" required style={{ display: "block", width: "100%", padding: 6 }} />
        </label>
        <label>
          Last name
          <input name="lastName" required style={{ display: "block", width: "100%", padding: 6 }} />
        </label>
        <label>
          Jersey number
          <input name="jerseyNumber" type="number" style={{ display: "block", width: "100%", padding: 6 }} />
        </label>
        <label>
          Class year
          <input name="classYear" placeholder="Fr / So / Jr / Sr" style={{ display: "block", width: "100%", padding: 6 }} />
        </label>
        <label>
          Position
          <input name="position" style={{ display: "block", width: "100%", padding: 6 }} />
        </label>
        <button type="submit" style={{ padding: 8, marginTop: 8 }}>
          Add player
        </button>
      </form>

      <h2 style={{ marginTop: 32 }}>Import Data</h2>
      <div style={{ display: "grid", gap: 16 }}>
        <ImportRosterButton />
        <CsvUploadForm />
      </div>
    </div>
  );
}
