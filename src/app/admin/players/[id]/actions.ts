"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { computeRates, FallStatCounts } from "@/lib/fallStats";
import { inningsToOuts } from "@/lib/pitchingStats";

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

  const overridden = formData.get("ratesOverridden") === "on";
  const computed = computeRates(counts);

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
 * K, BB, HBP — the counts a coach can realistically track by hand without
 * a Trackman feed. Singles aren't asked for directly (derived as
 * Hits - 2B - 3B - HR at display time). WHIP is always mechanically derived
 * from IP/H/BB. ER is a separate, optional field — when given, ERA is
 * derived from it the same way; when left blank, ERA stays null rather
 * than silently computing a false 0.00. BAA/K-BB%/Zone%/Chase%/Whiff% need
 * batters-faced and pitch-location counts this form doesn't ask for at
 * all, so those are always whatever the coach enters directly via the
 * override fields, never auto-calculated here. Those richer stats still
 * come through fine from a PDF report upload, which does have the data.
 */
function pitchingEntryDataFromForm(formData: FormData) {
  const outsRecorded = inningsToOuts(num(formData, "ipWhole"), num(formData, "ipPartial"));
  const hits = num(formData, "hits");
  const walks = num(formData, "walks");
  const strikeouts = num(formData, "strikeouts");
  const hitBatters = num(formData, "hitBatters");
  const appearances = Math.max(1, num(formData, "appearances") || 1);
  const earnedRuns = optNum(formData, "earnedRuns");

  const innings = outsRecorded / 3;
  const computedWhip = innings > 0 ? Math.round(((hits + walks) / innings) * 100) / 100 : null;
  const computedEra = earnedRuns !== null && innings > 0 ? Math.round(((earnedRuns * 9) / innings) * 100) / 100 : null;

  const overridden = formData.get("ratesOverridden") === "on";

  return {
    opponentLabel: String(formData.get("opponentLabel") ?? "").trim(),
    gameDate: new Date(String(formData.get("gameDate"))),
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
    earnedRuns: earnedRuns ?? 0,

    ratesOverridden: overridden,
    whip: overridden ? optNum(formData, "whip") : computedWhip,
    era: overridden ? optNum(formData, "era") : computedEra,
    baa: overridden ? optNum(formData, "baa") : null,
    kbbPct: overridden ? optNum(formData, "kbbPct") : null,
  };
}

export async function addPitchingGameEntry(playerId: string, formData: FormData) {
  await requireAdmin();
  await prisma.pitchingGameEntry.create({ data: { playerId, ...pitchingEntryDataFromForm(formData) } });
  revalidatePath(`/admin/players/${playerId}`);
}

// Scoped to importBatchId: null (manually-entered outings only) — a PDF-
// imported outing is edited/removed by re-uploading or deleting that upload,
// not through this form, so editing one here is a no-op rather than an error.
export async function updatePitchingGameEntry(playerId: string, entryId: string, formData: FormData) {
  await requireAdmin();
  await prisma.pitchingGameEntry.updateMany({
    where: { id: entryId, importBatchId: null },
    data: pitchingEntryDataFromForm(formData),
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
