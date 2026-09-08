import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PlayerProfile from "@/components/PlayerProfile";
import EditPlayerForm from "@/components/EditPlayerForm";
import DeletePlayerButton from "@/components/DeletePlayerButton";

export default async function AdminPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const player = await prisma.player.findUnique({ where: { id } });
  if (!player) notFound();

  const [
    fallStats,
    pitchRates,
    exitData,
    batTracking,
    pitchEvents,
    pitchingGameEntries,
    pitcherPitchTypes,
    pitcherPitchEvents,
    hitterGameStats,
    pitcherGameStats,
    motorPreferences,
    mavenProfile,
  ] = await Promise.all([
    prisma.fallStatEntry.findMany({ where: { playerId: id }, orderBy: { gameDate: "desc" } }),
    prisma.hitterPitchRate.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterExitData.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterBatTracking.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.pitchEvent.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 500 }),
    prisma.pitchingGameEntry.findMany({ where: { playerId: id }, orderBy: { gameDate: "desc" } }),
    prisma.pitcherPitchTypeSession.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 40 }),
    prisma.pitcherPitchEvent.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" }, take: 500 }),
    prisma.hitterGameStats.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" } }),
    prisma.pitcherGameStats.findMany({ where: { playerId: id }, orderBy: { sessionDate: "desc" } }),
    prisma.motorPreferencesProfile.findUnique({ where: { playerId: id } }),
    prisma.mavenProfile.findUnique({ where: { playerId: id } }),
  ]);

  return (
    <div>
      <PlayerProfile
        player={player}
        fallStats={fallStats}
        pitchRates={pitchRates}
        exitData={exitData}
        batTracking={batTracking}
        pitchEvents={pitchEvents}
        pitchingGameEntries={pitchingGameEntries}
        pitcherPitchTypes={pitcherPitchTypes}
        pitcherPitchEvents={pitcherPitchEvents}
        hitterGameStats={hitterGameStats}
        pitcherGameStats={pitcherGameStats}
        motorPreferences={motorPreferences}
        mavenProfile={mavenProfile}
        editable
      />

      <div className="card card-section">
        <h2>Edit Player Info</h2>
        <EditPlayerForm player={player} />
      </div>

      <div className="card card-section" style={{ borderColor: "var(--danger)" }}>
        <h2>Danger Zone</h2>
        <DeletePlayerButton playerId={player.id} playerName={`${player.firstName} ${player.lastName}`} />
      </div>
    </div>
  );
}
