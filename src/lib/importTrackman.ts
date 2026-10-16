import { prisma } from "@/lib/prisma";
import { parseCsvRecords } from "@/lib/csv";
import { resolveBatter, resolvePitcher } from "@/lib/playerMatching";
import {
  aggregatePitcherSession,
  aggregateSession,
  deriveOpponentLabel,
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
import { buildHitterReportData, buildPitcherReportData, PitcherSeasonRow } from "@/lib/gameReports";
import { generateHitterReportPdf, generatePitcherReportPdf } from "@/lib/pdf/generateReportPdf";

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
  let reportErrors = 0;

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
        const opponentLabel = deriveOpponentLabel(dateRows.map((r) => r.pitcherTeam));

        if (locatedRows.length > 0) {
          await prisma.pitchEvent.createMany({
            data: locatedRows.map((r) => ({
              playerId: player.id,
              importBatchId: batch.id,
              sessionDate,
              opponentLabel,
              plateX: r.plateSide!,
              plateZ: r.plateHeight!,
              pitchType: r.pitchType,
              pitchCall: r.pitchCall,
              playResult: r.playResult,
              pitcherThrows: r.pitcherThrows,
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
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel, ...pitchRates },
          });
        }
        if (exitData) {
          await prisma.hitterExitData.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel, ...exitData },
          });
        }
        if (batTracking) {
          await prisma.hitterBatTracking.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel, ...batTracking },
          });
        }

        // A report-rendering bug shouldn't take the whole upload down with
        // it — the stats above are the import's actual job; the report is
        // new and generated best-effort, same spirit as the warnings
        // counter for unlocated rows.
        try {
          const reportData = buildHitterReportData(dateRows, label, sessionDate, opponentLabel);
          const pdf = await generateHitterReportPdf(reportData);
          await prisma.gameReport.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel, role: "hitting", pdf },
          });
        } catch (err) {
          console.error(`Hitter report generation failed for ${label} on ${dateStr}:`, err);
          reportErrors++;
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
        const opponentLabel = deriveOpponentLabel(dateRows.map((r) => r.batterTeam));

        if (locatedRows.length > 0) {
          await prisma.pitcherPitchEvent.createMany({
            data: locatedRows.map((r) => ({
              playerId: player.id,
              importBatchId: batch.id,
              sessionDate,
              opponentLabel,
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
              inducedVertBreak: r.inducedVertBreak,
              horzBreak: r.horzBreak,
              releaseHeight: r.releaseHeight,
              extension: r.extension,
              vaa: r.vaa,
              tiltDegrees: r.tiltDegrees,
              launchAngle: r.launchAngle,
            })),
          });
        }

        const pitchTypeMetrics = aggregatePitcherSession(dateRows);
        for (const metrics of pitchTypeMetrics) {
          await prisma.pitcherPitchTypeSession.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel, ...metrics },
          });
        }

        try {
          // "Season to date" is everything this pitcher has thrown with a
          // session date on or before this one — filtered by date, not by
          // what's already been imported, so a CSV uploaded out of order
          // only ever affects reports on or after its own date, never ones
          // before it. This session's own rows (just inserted above) are
          // included, by design: season-to-date includes today's game.
          const seasonEvents = await prisma.pitcherPitchEvent.findMany({
            where: { playerId: player.id, sessionDate: { lte: sessionDate } },
            select: {
              pitchType: true,
              pitchCall: true,
              plateX: true,
              plateZ: true,
              batterSide: true,
              velocity: true,
              spinRate: true,
              inducedVertBreak: true,
              horzBreak: true,
              releaseHeight: true,
              extension: true,
              vaa: true,
              tiltDegrees: true,
              exitVelocity: true,
              launchAngle: true,
            },
          });
          const seasonRows: PitcherSeasonRow[] = seasonEvents.map((e) => ({
            pitchType: e.pitchType,
            pitchCall: e.pitchCall ?? "",
            plateSide: e.plateX,
            plateHeight: e.plateZ,
            batterSide: e.batterSide,
            velocity: e.velocity,
            spinRate: e.spinRate,
            inducedVertBreak: e.inducedVertBreak,
            horzBreak: e.horzBreak,
            releaseHeight: e.releaseHeight,
            extension: e.extension,
            vaa: e.vaa,
            tiltDegrees: e.tiltDegrees,
            exitVelocity: e.exitVelocity,
            launchAngle: e.launchAngle,
          }));

          const reportData = buildPitcherReportData(dateRows, seasonRows, label, sessionDate, opponentLabel);
          const pdf = await generatePitcherReportPdf(reportData);
          await prisma.gameReport.create({
            data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel, role: "pitching", pdf },
          });
        } catch (err) {
          console.error(`Pitcher report generation failed for ${label} on ${dateStr}:`, err);
          reportErrors++;
        }
      }
    }
  } catch (err) {
    await prisma.importBatch.update({ where: { id: batch.id }, data: { status: "failed" } });
    throw err;
  }

  if (warnings > 0 || reportErrors > 0) {
    await prisma.importBatch.update({ where: { id: batch.id }, data: { status: "processed_with_warnings" } });
  }

  return {
    batchId: batch.id,
    rowCount: hitterRows.length + pitcherRows.length,
    warnings,
    reportErrors,
    playersMatched: [...matchedPlayers],
    playersCreated: [...createdPlayers],
  };
}
