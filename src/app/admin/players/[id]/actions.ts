"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { computeRates, computePlateDisciplineRates, computeExPct, FallStatCounts } from "@/lib/fallStats";
import {
  inningsToOuts,
  computeManualPitchingRates,
  computePitchingRates,
  aggregatePitcherZoneCounts,
  utcDayRange,
} from "@/lib/pitchingStats";
import { num, optNum, optPct } from "@/lib/formHelpers";

function fallStatDataFromForm(formData: FormData) {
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
  const ex = num(formData, "ex");
  const exOpp = num(formData, "exOpp");

  const pitchesOutOfZone = optNum(formData, "pitchesOutOfZone");
  const swingsOutOfZone = optNum(formData, "swingsOutOfZone");
  const heartPitches = optNum(formData, "heartPitches");
  const heartSwings = optNum(formData, "heartSwings");
  const totalPitches = optNum(formData, "totalPitches");
  const poorDecisions = optNum(formData, "poorDecisions");
  const qualityAbs = optNum(formData, "qualityAbs");

  const overridden = formData.get("ratesOverridden") === "on";
  const computed = computeRates(counts);
  const computedPlateDiscipline = computePlateDisciplineRates({
    pitchesOutOfZone,
    swingsOutOfZone,
    heartPitches,
    heartSwings,
    totalPitches,
    poorDecisions,
    qualityAbs,
    pa: counts.pa,
  });
  const computedExPct = computeExPct(ex, exOpp);

  return {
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
    ex,
    exOpp,

    ratesOverridden: overridden,
    avg: overridden ? optNum(formData, "avg") : computed.avg,
    obp: overridden ? optNum(formData, "obp") : computed.obp,
    slg: overridden ? optNum(formData, "slg") : computed.slg,
    ops: overridden ? optNum(formData, "ops") : computed.ops,
    kPct: overridden ? optNum(formData, "kPct") : computed.kPct,
    bbPct: overridden ? optNum(formData, "bbPct") : computed.bbPct,
    exPct: computedExPct,

    pitchesOutOfZone,
    swingsOutOfZone,
    heartPitches,
    heartSwings,
    totalPitches,
    poorDecisions,
    qualityAbs,
    chaseRate: computedPlateDiscipline.chaseRate,
    movedOnRate: computedPlateDiscipline.movedOnRate,
    overallZonePct: computedPlateDiscipline.overallZonePct,
    qualityAtBatPct: computedPlateDiscipline.qualityAtBatPct,
  };
}

export async function addFallStatEntry(playerId: string, formData: FormData) {
  await requireAdmin();
  await prisma.fallStatEntry.create({ data: { playerId, ...fallStatDataFromForm(formData) } });
  revalidatePath(`/admin/players/${playerId}`);
}

export async function updateFallStatEntry(playerId: string, entryId: string, formData: FormData) {
  await requireAdmin();
  await prisma.fallStatEntry.update({ where: { id: entryId }, data: fallStatDataFromForm(formData) });
  revalidatePath(`/admin/players/${playerId}`);
}

export async function deleteFallStatEntry(playerId: string, entryId: string) {
  await requireAdmin();
  await prisma.fallStatEntry.delete({ where: { id: entryId } });
  revalidatePath(`/admin/players/${playerId}`);
}

/**
 * Manual pitching entry, deliberately narrow: App, IP, Hits, 2B/3B/HR,
 * K, BB, HBP, SAC, Batters Faced — the counts a coach can realistically
 * track by hand without a Trackman feed. Singles aren't asked for directly
 * (derived as Hits - 2B - 3B - HR at display time). WHIP is always
 * mechanically derived from IP/H/BB. ER is a separate, optional field —
 * when given, ERA is derived from it the same way; when left blank, ERA
 * stays null rather than silently computing a false 0.00. BAA/K-BB% derive
 * from Batters Faced (also optional, for the same no-guessing reason —
 * leaving it blank keeps both null rather than assuming 0 faced). Zone%/
 * Chase%/Whiff% need pitch-location counts this form doesn't ask for —
 * instead, if a Trackman CSV for this pitcher on this same gameDate has
 * already been uploaded, those get pulled from it automatically so a coach
 * never has to re-enter what Trackman already tracked; otherwise they stay
 * null (never guessed).
 */
async function pitchingEntryDataFromForm(playerId: string, formData: FormData) {
  const outsRecorded = inningsToOuts(num(formData, "ipWhole"), num(formData, "ipPartial"));
  const hits = num(formData, "hits");
  const walks = num(formData, "walks");
  const strikeouts = num(formData, "strikeouts");
  const hitBatters = num(formData, "hitBatters");
  const sacrificesAllowed = num(formData, "sacrificesAllowed");
  const battersFaced = optNum(formData, "battersFaced");
  const appearances = Math.max(1, num(formData, "appearances") || 1);
  const earnedRuns = optNum(formData, "earnedRuns");
  const gameDate = new Date(String(formData.get("gameDate")));
  const { whip: computedWhip, era: computedEra } = computeManualPitchingRates(outsRecorded, hits, walks, earnedRuns);

  const { start, end } = utcDayRange(gameDate);
  const trackmanEvents = await prisma.pitcherPitchEvent.findMany({
    where: { playerId, sessionDate: { gte: start, lt: end } },
    select: { isSwing: true, isMiss: true, isChase: true, isInZone: true },
  });
  const zoneCounts = aggregatePitcherZoneCounts(trackmanEvents);

  const {
    baa: computedBaa,
    kbbPct: computedKbbPct,
    zonePct,
    chasePct,
    whiffPct,
  } = computePitchingRates({
    outs: outsRecorded,
    earnedRuns: earnedRuns ?? 0,
    walks,
    hits,
    strikeouts,
    hitBatters,
    sacrificesAllowed,
    battersFaced,
    pitches: zoneCounts?.pitches ?? null,
    pitchesInZone: zoneCounts?.pitchesInZone ?? null,
    pitchesOutOfZone: zoneCounts?.pitchesOutOfZone ?? null,
    swings: zoneCounts?.swings ?? null,
    swingsOutOfZone: zoneCounts?.swingsOutOfZone ?? null,
    whiffs: zoneCounts?.whiffs ?? null,
  });

  const overridden = formData.get("ratesOverridden") === "on";

  return {
    opponentLabel: String(formData.get("opponentLabel") ?? "").trim(),
    gameDate,
    enteredBy: String(formData.get("enteredBy") ?? "").trim() || null,
    appearances,

    outsRecorded,
    hits,
    doublesAllowed: num(formData, "doublesAllowed"),
    triplesAllowed: num(formData, "triplesAllowed"),
    homeRunsAllowed: num(formData, "homeRunsAllowed"),
    walks,
    strikeouts,
    hitBatters,
    sacrificesAllowed,
    battersFaced,
    earnedRuns: earnedRuns ?? 0,

    pitches: zoneCounts?.pitches ?? null,
    pitchesInZone: zoneCounts?.pitchesInZone ?? null,
    pitchesOutOfZone: zoneCounts?.pitchesOutOfZone ?? null,
    swings: zoneCounts?.swings ?? null,
    swingsOutOfZone: zoneCounts?.swingsOutOfZone ?? null,
    whiffs: zoneCounts?.whiffs ?? null,

    ratesOverridden: overridden,
    whip: overridden ? optNum(formData, "whip") : computedWhip,
    era: overridden ? optNum(formData, "era") : computedEra,
    baa: overridden ? optNum(formData, "baa") : computedBaa,
    kbbPct: overridden ? optPct(formData, "kbbPct") : computedKbbPct,
    zonePct,
    chasePct,
    whiffPct,
  };
}

export async function addPitchingGameEntry(playerId: string, formData: FormData) {
  await requireAdmin();
  await prisma.pitchingGameEntry.create({ data: { playerId, ...(await pitchingEntryDataFromForm(playerId, formData)) } });
  revalidatePath(`/admin/players/${playerId}`);
}

// Scoped to importBatchId: null (manually-entered outings only) — a PDF-
// imported outing is edited/removed by re-uploading or deleting that upload,
// not through this form, so editing one here is a no-op rather than an error.
export async function updatePitchingGameEntry(playerId: string, entryId: string, formData: FormData) {
  await requireAdmin();
  await prisma.pitchingGameEntry.updateMany({
    where: { id: entryId, importBatchId: null },
    data: await pitchingEntryDataFromForm(playerId, formData),
  });
  revalidatePath(`/admin/players/${playerId}`);
}

export async function deletePitchingGameEntry(playerId: string, entryId: string) {
  await requireAdmin();
  await prisma.pitchingGameEntry.deleteMany({ where: { id: entryId, importBatchId: null } });
  revalidatePath(`/admin/players/${playerId}`);
}

export async function updatePlayer(playerId: string, formData: FormData) {
  await requireAdmin();

  const jerseyNumberRaw = String(formData.get("jerseyNumber") ?? "").trim();
  const trackmanIdRaw = String(formData.get("trackmanId") ?? "").trim();
  const trackmanPitcherIdRaw = String(formData.get("trackmanPitcherId") ?? "").trim();
  const loginIdentifierRaw = String(formData.get("loginIdentifier") ?? "").trim().toLowerCase();

  if (!loginIdentifierRaw) {
    throw new Error("Login ID is required");
  }

  await prisma.player.update({
    where: { id: playerId },
    data: {
      jerseyNumber: jerseyNumberRaw ? Number(jerseyNumberRaw) : null,
      classYear: String(formData.get("classYear") ?? "").trim() || null,
      position: String(formData.get("position") ?? "").trim() || null,
      trackmanId: trackmanIdRaw || null,
      trackmanPitcherId: trackmanPitcherIdRaw || null,
      loginIdentifier: loginIdentifierRaw,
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

export async function saveCresseyEval(playerId: string, formData: FormData) {
  await requireAdmin();
  const notes = String(formData.get("notes") ?? "");
  await prisma.cresseyEvalProfile.upsert({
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
