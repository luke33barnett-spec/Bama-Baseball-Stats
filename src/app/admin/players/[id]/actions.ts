"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { computeRates, FallStatCounts } from "@/lib/fallStats";
import { computePitchingRates, inningsToOuts } from "@/lib/pitchingStats";

function num(formData: FormData, key: string): number {
  const raw = formData.get(key);
  const n = Number(raw ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function optNum(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (raw === null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export async function addFallStatEntry(playerId: string, formData: FormData) {
  await requireAdmin();

  const counts: FallStatCounts = {
    pa: num(formData, "pa"),
    ab: num(formData, "ab"),
    h: num(formData, "h"),
    doubles: num(formData, "doubles"),
    triples: num(formData, "triples"),
    hr: num(formData, "hr"),
    bb: num(formData, "bb"),
    hbp: num(formData, "hbp"),
    sac: num(formData, "sac"),
    so: num(formData, "so"),
  };

  const overridden = formData.get("ratesOverridden") === "on";
  const computed = computeRates(counts);

  await prisma.fallStatEntry.create({
    data: {
      playerId,
      scrimmageLabel: String(formData.get("scrimmageLabel") ?? "").trim(),
      gameDate: new Date(String(formData.get("gameDate"))),
      enteredBy: String(formData.get("enteredBy") ?? "").trim() || null,

      pa: counts.pa,
      ab: counts.ab,
      r: num(formData, "r"),
      h: counts.h,
      doubles: counts.doubles,
      triples: counts.triples,
      hr: counts.hr,
      rbi: num(formData, "rbi"),
      so: counts.so,
      sb: num(formData, "sb"),
      cs: num(formData, "cs"),
      po: num(formData, "po"),
      hbp: counts.hbp,
      sac: counts.sac,
      bb: counts.bb,

      ex: optNum(formData, "ex"),
      exOpp: optNum(formData, "exOpp"),

      ratesOverridden: overridden,
      avg: overridden ? optNum(formData, "avg") : computed.avg,
      obp: overridden ? optNum(formData, "obp") : computed.obp,
      slg: overridden ? optNum(formData, "slg") : computed.slg,
      ops: overridden ? optNum(formData, "ops") : computed.ops,
      kPct: overridden ? optNum(formData, "kPct") : computed.kPct,
      bbPct: overridden ? optNum(formData, "bbPct") : computed.bbPct,

      pitchesOutOfZone: optNum(formData, "pitchesOutOfZone"),
      swingsOutOfZone: optNum(formData, "swingsOutOfZone"),
      chaseRate: optNum(formData, "chaseRate"),
      heartPitches: optNum(formData, "heartPitches"),
      heartSwings: optNum(formData, "heartSwings"),
      movedOnRate: optNum(formData, "movedOnRate"),
      overallZonePct: optNum(formData, "overallZonePct"),
      qualityAtBatPct: optNum(formData, "qualityAtBatPct"),
    },
  });

  revalidatePath(`/admin/players/${playerId}`);
}

export async function addPitchingGameEntry(playerId: string, formData: FormData) {
  await requireAdmin();

  const outsRecorded = inningsToOuts(num(formData, "ipWhole"), num(formData, "ipPartial"));
  const hits = num(formData, "hits");
  const walks = num(formData, "walks");
  const earnedRuns = num(formData, "earnedRuns");

  const overridden = formData.get("ratesOverridden") === "on";
  const computed = computePitchingRates(outsRecorded, earnedRuns, walks, hits);

  await prisma.pitchingGameEntry.create({
    data: {
      playerId,
      opponentLabel: String(formData.get("opponentLabel") ?? "").trim(),
      gameDate: new Date(String(formData.get("gameDate"))),
      enteredBy: String(formData.get("enteredBy") ?? "").trim() || null,

      outsRecorded,
      pitches: optNum(formData, "pitches"),
      battersFaced: optNum(formData, "battersFaced"),
      hits,
      runs: num(formData, "runs"),
      earnedRuns,
      walks,
      strikeouts: num(formData, "strikeouts"),
      homeRunsAllowed: num(formData, "homeRunsAllowed"),
      hitBatters: num(formData, "hitBatters"),

      ratesOverridden: overridden,
      era: overridden ? optNum(formData, "era") : computed.era,
      whip: overridden ? optNum(formData, "whip") : computed.whip,
    },
  });

  revalidatePath(`/admin/players/${playerId}`);
}

export async function updatePlayer(playerId: string, formData: FormData) {
  await requireAdmin();

  const jerseyNumberRaw = String(formData.get("jerseyNumber") ?? "").trim();
  const trackmanIdRaw = String(formData.get("trackmanId") ?? "").trim();
  const trackmanPitcherIdRaw = String(formData.get("trackmanPitcherId") ?? "").trim();

  await prisma.player.update({
    where: { id: playerId },
    data: {
      jerseyNumber: jerseyNumberRaw ? Number(jerseyNumberRaw) : null,
      classYear: String(formData.get("classYear") ?? "").trim() || null,
      position: String(formData.get("position") ?? "").trim() || null,
      trackmanId: trackmanIdRaw || null,
      trackmanPitcherId: trackmanPitcherIdRaw || null,
      active: formData.get("active") === "on",
    },
  });

  revalidatePath(`/admin/players/${playerId}`);
  revalidatePath("/admin/players");
}

export async function saveMotorPreferences(playerId: string, formData: FormData) {
  await requireAdmin();
  const notes = String(formData.get("notes") ?? "");
  await prisma.motorPreferencesProfile.upsert({
    where: { playerId },
    create: { playerId, data: { notes } },
    update: { data: { notes } },
  });
  revalidatePath(`/admin/players/${playerId}`);
}

export async function saveMavenProfile(playerId: string, formData: FormData) {
  await requireAdmin();
  const notes = String(formData.get("notes") ?? "");
  await prisma.mavenProfile.upsert({
    where: { playerId },
    create: { playerId, data: { notes } },
    update: { data: { notes } },
  });
  revalidatePath(`/admin/players/${playerId}`);
}
