import { Player } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseCsvRecords } from "@/lib/csv";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";
import {
  aggregatePitcherSession,
  aggregateSession,
  isBarrel,
  isInZone,
  isStrike,
  isSwing,
  isWhiff,
  parseTrackmanPitcherRow,
  parseTrackmanRow,
  totalBasesFor,
  TrackmanPitcherRow,
  TrackmanRow,
} from "@/lib/trackman";

/**
 * Matches a CSV "Last, First" name to an existing player, tolerating a
 * first-name spelling mismatch (a CSV's "Johnny" vs the roster's "John")
 * so it doesn't create a duplicate. Tries an exact first+last match first;
 * if that misses, falls back to last name alone — but only when the last
 * name is unique on the roster, so two unrelated players who happen to
 * share a last name (e.g. two Smiths) never get silently merged.
 */
async function resolveByName(fullName: string): Promise<Player | null> {
  const [lastNameRaw, firstNameRaw] = fullName.split(",").map((s) => s.trim());
  const lastName = lastNameRaw ?? fullName;
  const firstName = firstNameRaw ?? "";

  const exact = await prisma.player.findFirst({
    where: {
      lastName: { equals: lastName, mode: "insensitive" },
      firstName: { equals: firstName, mode: "insensitive" },
    },
  });
  if (exact) return exact;

  const sameLastName = await prisma.player.findMany({
    where: { lastName: { equals: lastName, mode: "insensitive" } },
  });
  return sameLastName.length === 1 ? sameLastName[0] : null;
}

async function resolveBatter(batterId: string, fullName: string): Promise<{ player: Player; created: boolean }> {
  const byTrackmanId = await prisma.player.findUnique({ where: { trackmanId: batterId } });
  if (byTrackmanId) return { player: byTrackmanId, created: false };

  const byName = await resolveByName(fullName);
  if (byName) {
    const updated = await prisma.player.update({ where: { id: byName.id }, data: { trackmanId: batterId } });
    return { player: updated, created: false };
  }

  const [lastNameRaw, firstNameRaw] = fullName.split(",").map((s) => s.trim());
  const lastName = lastNameRaw ?? fullName;
  const firstName = firstNameRaw ?? "";
  const loginIdentifier = await generateLoginIdentifier(lastName, null);
  const passwordHash = await hashPassword(defaultPasswordFor(lastName));
  const created = await prisma.player.create({
    data: { firstName, lastName, trackmanId: batterId, loginIdentifier, passwordHash },
  });
  return { player: created, created: true };
}

async function resolvePitcher(pitcherId: string, fullName: string): Promise<{ player: Player; created: boolean }> {
  const byTrackmanId = await prisma.player.findUnique({ where: { trackmanPitcherId: pitcherId } });
  if (byTrackmanId) return { player: byTrackmanId, created: false };

  const byName = await resolveByName(fullName);
  if (byName) {
    const updated = await prisma.player.update({ where: { id: byName.id }, data: { trackmanPitcherId: pitcherId } });
    return { player: updated, created: false };
  }

  const [lastNameRaw, firstNameRaw] = fullName.split(",").map((s) => s.trim());
  const lastName = lastNameRaw ?? fullName;
  const firstName = firstNameRaw ?? "";
  const loginIdentifier = await generateLoginIdentifier(lastName, null);
  const passwordHash = await hashPassword(defaultPasswordFor(lastName));
  const created = await prisma.player.create({
    data: { firstName, lastName, trackmanPitcherId: pitcherId, loginIdentifier, passwordHash },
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
  const hitterRows = allRecords.map(parseTrackmanRow).filter((r): r is TrackmanRow => r !== null);
  const pitcherRows = allRecords.map(parseTrackmanPitcherRow).filter((r): r is TrackmanPitcherRow => r !== null);

  const batch = await prisma.importBatch.create({
    data: {
      dataType: "trackman_csv",
      sourceFilename: filename,
      uploadedBy: uploadedBy ?? null,
      rowCount: hitterRows.length + pitcherRows.length,
      status: "processed",
    },
  });

  const matchedPlayers = new Set<string>();
  const createdPlayers = new Set<string>();
  let warnings = 0;

  try {
    const byBatter = groupBy(hitterRows, (r) => r.batterId);

    for (const [batterId, batterRows] of byBatter) {
      const { player, created } = await resolveBatter(batterId, batterRows[0].batterName);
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

    const byPitcher = groupBy(pitcherRows, (r) => r.pitcherId);

    for (const [pitcherId, pRows] of byPitcher) {
      const { player, created } = await resolvePitcher(pitcherId, pRows[0].pitcherName);
      const label = `${player.firstName} ${player.lastName}`.trim();
      (created ? createdPlayers : matchedPlayers).add(label);

      const byDate = groupBy(pRows, (r) => r.date);

      for (const [dateStr, dateRows] of byDate) {
        const sessionDate = new Date(dateStr);
        if (Number.isNaN(sessionDate.getTime())) {
          warnings += dateRows.length;
          continue;
        }

        const locatedRows = dateRows.filter((r) => r.plateSide !== null && r.plateHeight !== null);
        warnings += dateRows.length - locatedRows.length;

        if (locatedRows.length > 0) {
          await prisma.pitcherPitchEvent.createMany({
            data: locatedRows.map((r) => ({
              playerId: player.id,
              importBatchId: batch.id,
              sessionDate,
              plateX: r.plateSide!,
              plateZ: r.plateHeight!,
              pitchType: r.pitchType,
              pitchCall: r.pitchCall,
              playResult: r.playResult,
              batterSide: r.batterSide,
              velocity: r.velocity,
              spinRate: r.spinRate,
              exitVelocity: r.exitVelocity,
              isSwing: isSwing(r.pitchCall),
              isMiss: isWhiff(r.pitchCall),
              isChase: isSwing(r.pitchCall) && !isInZone(r.plateSide, r.plateHeight),
              isInZone: isInZone(r.plateSide, r.plateHeight),
              isStrike: isStrike(r.pitchCall),
            })),
          });
        }

        const pitchTypeMetrics = aggregatePitcherSession(dateRows);
        for (const metrics of pitchTypeMetrics) {
          await prisma.pitcherPitchTypeSession.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, ...metrics },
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
    rowCount: hitterRows.length + pitcherRows.length,
    warnings,
    playersMatched: [...matchedPlayers],
    playersCreated: [...createdPlayers],
  };
}
