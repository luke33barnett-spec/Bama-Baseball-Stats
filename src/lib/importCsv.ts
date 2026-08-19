import { ImportDataType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseCsvRecords } from "@/lib/csv";

function num(record: Record<string, string>, key: string): number | null {
  const raw = record[key];
  if (raw === undefined || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function bool(record: Record<string, string>, key: string): boolean {
  const raw = (record[key] ?? "").toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes" || raw === "y";
}

function date(record: Record<string, string>, key: string): Date | null {
  const raw = record[key];
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Column names expected in the CSV, matching the field names in the schema
 * design doc (snake_case, standard Trackman-style export). Adjust here once
 * real sample files are available.
 */
export async function importCsvForPlayer(params: {
  playerId: string;
  dataType: ImportDataType;
  filename: string;
  csvText: string;
  uploadedBy?: string;
}) {
  const { playerId, dataType, filename, csvText, uploadedBy } = params;
  const records = parseCsvRecords(csvText);

  let warnings = 0;

  const batch = await prisma.importBatch.create({
    data: {
      dataType,
      sourceFilename: filename,
      uploadedBy: uploadedBy ?? null,
      rowCount: records.length,
      status: "processed",
    },
  });

  try {
    if (dataType === "pitch_rates") {
      for (const r of records) {
        const sessionDate = date(r, "session_date");
        if (!sessionDate) {
          warnings++;
          continue;
        }
        await prisma.hitterPitchRate.create({
          data: {
            playerId,
            importBatchId: batch.id,
            sessionDate,
            swingPct: num(r, "swing_pct"),
            missPct: num(r, "miss_pct"),
            contactPct: num(r, "contact_pct"),
            chasePct: num(r, "chase_pct"),
            inZoneWhiffPct: num(r, "in_zone_whiff_pct"),
          },
        });
      }
    } else if (dataType === "exit_data") {
      for (const r of records) {
        const sessionDate = date(r, "session_date");
        if (!sessionDate) {
          warnings++;
          continue;
        }
        await prisma.hitterExitData.create({
          data: {
            playerId,
            importBatchId: batch.id,
            sessionDate,
            exitVelocityAvg: num(r, "exit_velocity_avg"),
            exitVelocity90th: num(r, "exit_velocity_90th"),
            launchAngleAvg: num(r, "launch_angle_avg"),
            hit95Pct: num(r, "hit_95_pct"),
            barrelPct: num(r, "barrel_pct"),
            maxExitVelocity: num(r, "max_exit_velocity"),
            hardHitPct: num(r, "hard_hit_pct"),
          },
        });
      }
    } else if (dataType === "bat_tracking") {
      for (const r of records) {
        const sessionDate = date(r, "session_date");
        if (!sessionDate) {
          warnings++;
          continue;
        }
        await prisma.hitterBatTracking.create({
          data: {
            playerId,
            importBatchId: batch.id,
            sessionDate,
            batSpeed: num(r, "bat_speed"),
            batAttackAngle: num(r, "bat_attack_angle"),
            batImpactAngle: num(r, "bat_impact_angle"),
          },
        });
      }
    } else if (dataType === "pitch_events") {
      for (const r of records) {
        const sessionDate = date(r, "session_date");
        const plateX = num(r, "plate_x");
        const plateZ = num(r, "plate_z");
        if (!sessionDate || plateX === null || plateZ === null) {
          warnings++;
          continue;
        }
        await prisma.pitchEvent.create({
          data: {
            playerId,
            importBatchId: batch.id,
            sessionDate,
            plateX,
            plateZ,
            pitchType: r["pitch_type"] || null,
            exitVelocity: num(r, "exit_velocity"),
            isSwing: bool(r, "is_swing"),
            isMiss: bool(r, "is_miss"),
            isChase: bool(r, "is_chase"),
            isBarrel: bool(r, "is_barrel"),
            isInZone: bool(r, "is_in_zone"),
            slgValue: num(r, "slg_value"),
          },
        });
      }
    }
  } catch (err) {
    await prisma.importBatch.update({ where: { id: batch.id }, data: { status: "failed" } });
    throw err;
  }

  if (warnings > 0) {
    await prisma.importBatch.update({ where: { id: batch.id }, data: { status: "processed_with_warnings" } });
  }

  return { batchId: batch.id, rowCount: records.length, warnings };
}
