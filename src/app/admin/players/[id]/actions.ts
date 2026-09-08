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

/**
 * Manual pitching entry, deliberately narrow: App, IP, Hits, 2B/3B/HR,
 * K, BB, HBP — the counts a coach can realistically track by hand without
 * a Trackman feed. Singles aren't asked for directly (derived as
 * Hits - 2B - 3B - HR at display time). WHIP is the only rate stored here
 * (mechanically derivable from IP/H/BB, no judgment call involved); ERA
 * needs earned-run data this form doesn't collect, so it's left null
 * rather than silently computing a false 0.00 — same for BAA/K-BB%/Zone%/
 * Chase%/Whiff%, which need batters-faced and pitch-location counts this
 * form doesn't ask for either. Those richer stats still come through
 * fine from a PDF report upload, which does have the data for them.
 */
export async function addPitchingGameEntry(playerId: string, formData: FormData) {
  await requireAdmin();

  const outsRecorded = inningsToOuts(num(formData, "ipWhole"), num(formData, "ipPartial"));
  const hits = num(formData, "hits");
  const walks = num(formData, "walks");
  const strikeouts = num(formData, "strikeouts");
  const hitBatters = num(formData, "hitBatters");
  const appearances = Math.max(1, num(formData, "appearances") || 1);

  const innings = outsRecorded / 3;
  const computedWhip = innings > 0 ? Math.round(((hits + walks) / innings) * 100) / 100 : null;

  // ERA/BAA/K-BB% can't be derived from the box score this form collects
  // (no earned runs or batters-faced count), so they're always whatever the
  // coach enters directly, not auto-calculated.
  const overridden = formData.get("ratesOverridden") === "on";

  await prisma.pitchingGameEntry.create({
    data: {
      playerId,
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

      ratesOverridden: overridden,
      whip: overridden ? optNum(formData, "whip") : computedWhip,
      era: overridden ? optNum(formData, "era") : null,
      baa: overridden ? optNum(formData, "baa") : null,
      kbbPct: overridden ? optNum(formData, "kbbPct") : null,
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
