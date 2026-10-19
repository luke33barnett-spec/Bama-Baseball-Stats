import { prisma } from "@/lib/prisma";
import {
  BAT_TRACKING_COLUMNS,
  buildBatTrackingLeaderboardRows,
  buildExitDataLeaderboardRows,
  buildHittingFallStatsLeaderboardRows,
  buildPitchingLeaderboardRows,
  buildPlateDisciplinePitchRatesLeaderboardRows,
  EXIT_DATA_COLUMNS,
  HITTING_FALL_STATS_COLUMNS,
  PITCHING_LEADERBOARD_COLUMNS,
  PLATE_DISCIPLINE_PITCH_RATES_COLUMNS,
} from "@/lib/leaderboards";
import LeaderboardTable from "@/components/leaderboards/LeaderboardTable";

export default async function LeaderboardsPage() {
  const [players, pitchingEntries, fallStats, pitchEvents, batTracking] = await Promise.all([
    prisma.player.findMany({ where: { active: true }, select: { id: true, firstName: true, lastName: true } }),
    prisma.pitchingGameEntry.findMany(),
    prisma.fallStatEntry.findMany(),
    prisma.pitchEvent.findMany(),
    prisma.hitterBatTracking.findMany(),
  ]);

  return (
    <div>
      <h1>Leaderboards</h1>

      <div className="card card-section">
        <h2>Pitching — Fall Stats</h2>
        <LeaderboardTable
          columns={PITCHING_LEADERBOARD_COLUMNS}
          rows={buildPitchingLeaderboardRows(players, pitchingEntries)}
          nameHrefBase="/admin/players"
        />
      </div>

      <div className="card card-section">
        <h2>Hitting — Fall Stats</h2>
        <LeaderboardTable
          columns={HITTING_FALL_STATS_COLUMNS}
          rows={buildHittingFallStatsLeaderboardRows(players, fallStats)}
          nameHrefBase="/admin/players"
        />
      </div>

      <div className="card card-section">
        <h2>Plate Discipline &amp; Pitch Rates</h2>
        <LeaderboardTable
          columns={PLATE_DISCIPLINE_PITCH_RATES_COLUMNS}
          rows={buildPlateDisciplinePitchRatesLeaderboardRows(players, fallStats, pitchEvents)}
          nameHrefBase="/admin/players"
        />
      </div>

      <div className="card card-section">
        <h2>Exit Data</h2>
        <LeaderboardTable
          columns={EXIT_DATA_COLUMNS}
          rows={buildExitDataLeaderboardRows(players, pitchEvents)}
          nameHrefBase="/admin/players"
        />
      </div>

      <div className="card card-section">
        <h2>Bat Tracking</h2>
        <p className="muted" style={{ marginTop: -8, marginBottom: 12, fontSize: 13 }}>
          Averaged across sessions, not swings — Trackman doesn&apos;t persist raw bat speed per pitch, only each session&apos;s own
          average.
        </p>
        <LeaderboardTable
          columns={BAT_TRACKING_COLUMNS}
          rows={buildBatTrackingLeaderboardRows(players, batTracking)}
          nameHrefBase="/admin/players"
        />
      </div>
    </div>
  );
}
