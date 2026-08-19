import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PlayerProfile from "@/components/PlayerProfile";
import EditPlayerForm from "@/components/EditPlayerForm";

export default async function AdminPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const player = await prisma.player.findUnique({ where: { id } });
  if (!player) notFound();

  const [fallStats, pitchRates, exitData, batTracking, pitchEvents, motorPreferences, mavenProfile] = await Promise.all([
    prisma.fallStatEntry.findMany({ where: { playerId: id }, orderBy: { gameDate: "desc" } }),
    prisma.hitterPitchRate.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterExitData.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterBatTracking.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.pitchEvent.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 500 }),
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
        pitchEvents={pitchEvents}
        motorPreferences={motorPreferences}
        mavenProfile={mavenProfile}
        editable
      />

      <section>
        <h2>Edit Player Info</h2>
        <EditPlayerForm player={player} />
      </section>
    </div>
  );
}
