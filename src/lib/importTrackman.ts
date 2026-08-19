import { Player } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseCsvRecords } from "@/lib/csv";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";
import {
  aggregateSession,
  isBarrel,
  isInZone,
  isSwing,
  isWhiff,
  parseTrackmanRow,
  totalBasesFor,
  TrackmanRow,
} from "@/lib/trackman";

async function resolvePlayer(batterId: string, fullName: string): Promise<{ player: Player; created: boolean }> {
  const byTrackmanId = await prisma.player.findUnique({ where: { trackmanId: batterId } });
  if (byTrackmanId) return { player: byTrackmanId, created: false };

  const [lastNameRaw, firstNameRaw] = fullName.split(",").map((s) => s.trim());
  const lastName = lastNameRaw ?? fullName;
  const firstName = firstNameRaw ?? "";

  const byName = await prisma.player.findFirst({
    where: {
      lastName: { equals: lastName, mode: "insensitive" },
      firstName: { equals: firstName, mode: "insensitive" },
    },
  });
  if (byName) {
    const updated = await prisma.player.update({ where: { id: byName.id }, data: { trackmanId: batterId } });
    return { player: updated, created: false };
  }

  const loginIdentifier = await generateLoginIdentifier(lastName, null);
  const passwordHash = await hashPassword(defaultPasswordFor(lastName));
  const created = await prisma.player.create({
    data: { firstName, lastName, trackmanId: batterId, loginIdentifier, passwordHash },
  });
  return { player: created, created: true };
}

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(item);
  }
  return map;
}

export async function importTrackmanCsv(params: { filename: string; csvText: string; uploadedBy?: string }) {
  const { filename, csvText, uploadedBy } = params;

  const allRecords = parseCsvRecords(csvText);
  const ourRows = allRecords
    .map(parseTrackmanRow)
    .filter((r): r is TrackmanRow => r !== null);

  const batch = await prisma.importBatch.create({
    data: {
      dataType: "trackman_csv",
      sourceFilename: filename,
      uploadedBy: uploadedBy ?? null,
      rowCount: ourRows.length,
      status: "processed",
    },
  });

  const matchedPlayers = new Set<string>();
  const createdPlayers = new Set<string>();
  let warnings = 0;

  try {
    const byBatter = groupBy(ourRows, (r) => r.batterId);

    for (const [batterId, batterRows] of byBatter) {
      const { player, created } = await resolvePlayer(batterId, batterRows[0].batterName);
      const label = `${player.firstName} ${player.lastName}`.trim();
      (created ? createdPlayers : matchedPlayers).add(label);

      const byDate = groupBy(batterRows, (r) => r.date);

      for (const [dateStr, dateRows] of byDate) {
        const sessionDate = new Date(dateStr);
        if (Number.isNaN(sessionDate.getTime())) {
          warnings += dateRows.length;
          continue;
        }

        const locatedRows = dateRows.filter((r) => r.plateSide !== null && r.plateHeight !== null);
        warnings += dateRows.length - locatedRows.length;

        if (locatedRows.length > 0) {
          await prisma.pitchEvent.createMany({
            data: locatedRows.map((r) => ({
              playerId: player.id,
              importBatchId: batch.id,
              sessionDate,
              plateX: r.plateSide!,
              plateZ: r.plateHeight!,
              pitchType: r.pitchType,
              pitchCall: r.pitchCall,
              playResult: r.playResult,
              exitVelocity: r.exitVelocity,
              launchAngle: r.launchAngle,
              isSwing: isSwing(r.pitchCall),
              isMiss: isWhiff(r.pitchCall),
              isChase: isSwing(r.pitchCall) && !isInZone(r.plateSide, r.plateHeight),
              isBarrel: isBarrel(r.exitVelocity, r.launchAngle),
              isInZone: isInZone(r.plateSide, r.plateHeight),
              slgValue: r.pitchCall === "InPlay" ? totalBasesFor(r.playResult) : null,
            })),
          });
        }

        const { pitchRates, exitData, batTracking } = aggregateSession(dateRows);

        if (pitchRates) {
          await prisma.hitterPitchRate.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, ...pitchRates },
          });
        }
        if (exitData) {
          await prisma.hitterExitData.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, ...exitData },
          });
        }
        if (batTracking) {
          await prisma.hitterBatTracking.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, ...batTracking },
          });
        }
      }
    }
  } catch (err) {
    await prisma.importBatch.update({ where: { id: batch.id }, data: { status: "failed" } });
    throw err;
  }

  if (warnings > 0) {
    await prisma.importBatch.update({ where: { id: batch.id }, data: { status: "processed_with_warnings" } });
  }

  return {
    batchId: batch.id,
    rowCount: ourRows.length,
    warnings,
    playersMatched: [...matchedPlayers],
    playersCreated: [...createdPlayers],
  };
}
