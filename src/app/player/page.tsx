import { requirePlayer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import PlayerProfile from "@/components/PlayerProfile";

export default async function PlayerHomePage() {
  const player = await requirePlayer();
  if (!player) return null;

  const [fallStats, pitchRates, exitData, batTracking, motorPreferences, mavenProfile] = await Promise.all([
    prisma.fallStatEntry.findMany({ where: { playerId: player.id }, orderBy: { gameDate: "desc" } }),
    prisma.hitterPitchRate.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterExitData.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.hitterBatTracking.findMany({ where: { playerId: player.id }, orderBy: { sessionDate: "desc" }, take: 10 }),
    prisma.motorPreferencesProfile.findUnique({ where: { playerId: player.id } }),
    prisma.mavenProfile.findUnique({ where: { playerId: player.id } }),
  ]);

  return (
    <PlayerProfile
      player={player}
      fallStats={fallStats}
      pitchRates={pitchRates}
      exitData={exitData}
      batTracking={batTracking}
      motorPreferences={motorPreferences}
      mavenProfile={mavenProfile}
      editable={false}
    />
  );
}
