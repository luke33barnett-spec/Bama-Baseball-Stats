import { requirePlayer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import PlayerProfile from "@/components/PlayerProfile";

export default async function PlayerHomePage() {
  const player = await requirePlayer();
  if (!player) return null;

  const [
    fallStats,
    pitchRates,
    exitData,
    batTracking,
    pitchEvents,
    pitchingGameEntries,
    pitcherPitchTypes,
    pitcherPitchEvents,
    gameReports,
    motorPreferences,
    cresseyEval,
    mavenProfile,
  ] = await Promise.all([
    prisma.fallStatEntry.findMany({ where: { playerId: player.id }, orderBy: { gameDate: "desc" } }),
    prisma.hitterPitchRate.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterExitData.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterBatTracking.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.pitchEvent.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 500 }),
    prisma.pitchingGameEntry.findMany({ where: { playerId: player.id }, orderBy: { gameDate: "desc" } }),
    prisma.pitcherPitchTypeSession.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 40 }),
    prisma.pitcherPitchEvent.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 500 }),
    prisma.gameReport.findMany({
      where: { playerId: player.id },
      orderBy: { sessionDate: "desc" },
      select: { id: true, sessionDate: true, opponentLabel: true, role: true, createdAt: true },
    }),
    prisma.motorPreferencesProfile.findUnique({ where: { playerId: player.id } }),
    prisma.cresseyEvalProfile.findUnique({ where: { playerId: player.id } }),
    prisma.mavenProfile.findUnique({ where: { playerId: player.id } }),
  ]);

  return (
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
      gameReports={gameReports}
      motorPreferences={motorPreferences}
      cresseyEval={cresseyEval}
      mavenProfile={mavenProfile}
      editable={false}
    />
  );
}
