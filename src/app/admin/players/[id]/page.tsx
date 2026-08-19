import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PlayerProfile from "@/components/PlayerProfile";
import CsvUploadForm from "@/components/CsvUploadForm";

export default async function AdminPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const player = await prisma.player.findUnique({ where: { id } });
  if (!player) notFound();

  const [fallStats, pitchRates, exitData, batTracking, motorPreferences, mavenProfile] = await Promise.all([
    prisma.fallStatEntry.findMany({ where: { playerId: id }, orderBy: { gameDate: "desc" } }),
    prisma.hitterPitchRate.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterExitData.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterBatTracking.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.motorPreferencesProfile.findUnique({ where: { playerId: id } }),
    prisma.mavenProfile.findUnique({ where: { playerId: id } }),
  ]);

  return (
    <div style={{ display: "grid", gap: 32 }}>
      <PlayerProfile
        player={player}
        fallStats={fallStats}
        pitchRates={pitchRates}
        exitData={exitData}
        batTracking={batTracking}
        motorPreferences={motorPreferences}
        mavenProfile={mavenProfile}
        editable
      />

      <section>
        <h2>Upload CSV Data</h2>
        <p style={{ color: "#666", fontSize: 14 }}>
          Stand-in for the future Trackman API connection. Upload a CSV export for this player.
        </p>
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(2, 1fr)", maxWidth: 640 }}>
          <CsvUploadForm playerId={player.id} dataType="pitch_rates" label="Pitch Rates" />
          <CsvUploadForm playerId={player.id} dataType="exit_data" label="Exit Data" />
          <CsvUploadForm playerId={player.id} dataType="bat_tracking" label="Bat Tracking" />
          <CsvUploadForm playerId={player.id} dataType="pitch_events" label="Heat Map / Pitch Events" />
        </div>
      </section>
    </div>
  );
}
