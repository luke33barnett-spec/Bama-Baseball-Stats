"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";
import { ROSTER_2026 } from "@/lib/roster2026";
import {
  computeRates,
  computePlateDisciplineRates,
  computeExPct,
  FallStatCounts,
  BULK_FALL_STAT_FIELDS,
} from "@/lib/fallStats";
import { num, optNum } from "@/lib/formHelpers";
import {
  inningsToOuts,
  computeManualPitchingRates,
  computePitchingRates,
  aggregatePitcherZoneCounts,
  utcDayRange,
  BULK_PITCHING_COUNT_FIELDS,
} from "@/lib/pitchingStats";

export async function createPlayer(formData: FormData) {
  await requireAdmin();

  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const jerseyNumberRaw = String(formData.get("jerseyNumber") ?? "").trim();
  const jerseyNumber = jerseyNumberRaw ? Number(jerseyNumberRaw) : null;
  const classYear = String(formData.get("classYear") ?? "").trim() || null;
  const position = String(formData.get("position") ?? "").trim() || null;

  if (!firstName || !lastName) {
    throw new Error("First name and last name are required");
  }
  if (jerseyNumberRaw && !Number.isFinite(jerseyNumber)) {
    throw new Error("Jersey number must be a number");
  }

  const loginIdentifier = await generateLoginIdentifier(lastName, jerseyNumber);
  const passwordHash = await hashPassword(defaultPasswordFor(lastName));

  const player = await prisma.player.create({
    data: {
      firstName,
      lastName,
      jerseyNumber,
      classYear,
      position,
      loginIdentifier,
      passwordHash,
    },
  });

  revalidatePath("/admin/players");
  redirect(`/admin/players/${player.id}`);
}

export async function setPlayerActive(playerId: string, active: boolean) {
  await requireAdmin();
  await prisma.player.update({ where: { id: playerId }, data: { active } });
  revalidatePath("/admin/players");
}

/**
 * Permanently deletes a player and everything tied to them (fall stats,
 * CSV-derived data, profiles) via cascade. Mainly for cleaning up
 * duplicates created by name inconsistencies across CSV uploads (e.g. a
 * "Johnny Lemm" record that should have matched the existing "John Lemm").
 */
export async function deletePlayer(playerId: string) {
  await requireAdmin();
  await prisma.player.delete({ where: { id: playerId } });
  revalidatePath("/admin/players");
  redirect("/admin/players");
}

/**
 * Bulk version of deletePlayer, for clearing out players left behind by
 * deleted CSV uploads — deleting an ImportBatch removes the stats it
 * created, but not the Player it auto-matched/created along the way,
 * since Player isn't owned by ImportBatch. Used by the "players not on
 * this roster" cleanup panel; each id is deleted with the same cascade
 * (all of that player's stats) as the single-player path.
 */
export async function deletePlayers(playerIds: string[]) {
  await requireAdmin();
  await prisma.player.deleteMany({ where: { id: { in: playerIds } } });
  revalidatePath("/admin/players");
}

/**
 * Permanently deletes an upload (CSV or PDF) and everything it produced —
 * pitch events, pitch-type sessions, and (for a PDF report) the game log
 * entry it created — via cascade. Mainly for a duplicate re-upload.
 */
export async function deleteImportBatch(batchId: string) {
  await requireAdmin();
  await prisma.importBatch.delete({ where: { id: batchId } });
  revalidatePath("/admin/players");
}

/**
 * Loads ROSTER_2026, matching each entry to an existing player by exact
 * first+last name. Matching by name rather than jersey number is
 * deliberate: jersey numbers get reassigned between roster updates (a new
 * walk-on can end up with a number a since-departed player used to wear),
 * so keying off the number would risk silently renaming that old player's
 * record — and its stats history — into the new one's.
 *
 * This intentionally does NOT use resolveByName's last-name-only fallback
 * (the tolerant "Johnny" vs "John" matcher used for CSV/PDF rows against an
 * already-settled roster): within this same loop, two different new
 * players can share a last name (e.g. importing both an "Evan Taylor" and
 * a "Chandler Taylor" that weren't in the DB before this run) — the first
 * one gets created, and by the time the second is processed "Taylor" is no
 * longer ambiguous, so the fallback would wrongly match them together and
 * overwrite the first player's jersey number instead of creating the
 * second. Exact matching only avoids that; the cost is that a genuine
 * first-name spelling drift between roster versions creates a duplicate
 * instead of correcting in place, cleanable via Delete Player like any
 * other duplicate. A match only updates the jersey number (and
 * position/classYear if this entry happens to specify them); a name with
 * no match gets a new player record. Safe to re-run.
 */
export async function importRoster2026() {
  await requireAdmin();

  let created = 0;
  let updated = 0;

  for (const entry of ROSTER_2026) {
    const existing = await prisma.player.findFirst({
      where: {
        firstName: { equals: entry.firstName, mode: "insensitive" },
        lastName: { equals: entry.lastName, mode: "insensitive" },
      },
    });

    if (existing) {
      await prisma.player.update({
        where: { id: existing.id },
        data: {
          jerseyNumber: entry.jerseyNumber,
          ...(entry.position ? { position: entry.position } : {}),
          ...(entry.classYear ? { classYear: entry.classYear } : {}),
        },
      });
      updated++;
    } else {
      const loginIdentifier = await generateLoginIdentifier(entry.lastName, entry.jerseyNumber);
      const passwordHash = await hashPassword(defaultPasswordFor(entry.lastName));
      await prisma.player.create({
        data: {
          firstName: entry.firstName,
          lastName: entry.lastName,
          jerseyNumber: entry.jerseyNumber,
          position: entry.position ?? null,
          classYear: entry.classYear ?? null,
          loginIdentifier,
          passwordHash,
        },
      });
      created++;
    }
  }

  revalidatePath("/admin/players");
  return { created, updated };
}

/**
 * One entry per player who was marked "Played" on the bulk-entry grid,
 * sharing a single scrimmage/date/entered-by across the whole batch.
 * Fields are read per-player as "<field>_<playerId>" (see BulkFallStatForm).
 * Rates are always auto-calculated here — no per-row override, unlike the
 * single-player form; use that form afterward for a specific correction.
 */
export async function addBulkFallStatEntries(formData: FormData) {
  await requireAdmin();

  const scrimmageLabel = String(formData.get("scrimmageLabel") ?? "").trim();
  const gameDate = new Date(String(formData.get("gameDate")));
  const enteredBy = String(formData.get("enteredBy") ?? "").trim() || null;

  const players = await prisma.player.findMany({ where: { active: true }, select: { id: true } });

  for (const player of players) {
    if (formData.get(`played_${player.id}`) !== "on") continue;

    const counts: FallStatCounts = {
      pa: num(formData, `pa_${player.id}`),
      ab: num(formData, `ab_${player.id}`),
      h: num(formData, `h_${player.id}`),
      doubles: num(formData, `doubles_${player.id}`),
      triples: num(formData, `triples_${player.id}`),
      hr: num(formData, `hr_${player.id}`),
      bb: num(formData, `bb_${player.id}`),
      hbp: num(formData, `hbp_${player.id}`),
      sac: num(formData, `sac_${player.id}`),
      so: num(formData, `so_${player.id}`),
    };
    const rates = computeRates(counts);

    const ex = num(formData, `ex_${player.id}`);
    const exOpp = num(formData, `exOpp_${player.id}`);

    const pitchesOutOfZone = optNum(formData, `pitchesOutOfZone_${player.id}`);
    const swingsOutOfZone = optNum(formData, `swingsOutOfZone_${player.id}`);
    const heartPitches = optNum(formData, `heartPitches_${player.id}`);
    const heartSwings = optNum(formData, `heartSwings_${player.id}`);
    const totalPitches = optNum(formData, `totalPitches_${player.id}`);
    const poorDecisions = optNum(formData, `poorDecisions_${player.id}`);
    const qualityAbs = optNum(formData, `qualityAbs_${player.id}`);

    const plateDisciplineRates = computePlateDisciplineRates({
      pitchesOutOfZone,
      swingsOutOfZone,
      heartPitches,
      heartSwings,
      totalPitches,
      poorDecisions,
      qualityAbs,
      pa: counts.pa,
    });

    await prisma.fallStatEntry.create({
      data: {
        playerId: player.id,
        scrimmageLabel,
        gameDate,
        enteredBy,

        pa: counts.pa,
        ab: counts.ab,
        r: num(formData, `r_${player.id}`),
        h: counts.h,
        doubles: counts.doubles,
        triples: counts.triples,
        hr: counts.hr,
        rbi: num(formData, `rbi_${player.id}`),
        so: counts.so,
        sb: num(formData, `sb_${player.id}`),
        cs: num(formData, `cs_${player.id}`),
        po: num(formData, `po_${player.id}`),
        hbp: counts.hbp,
        sac: counts.sac,
        bb: counts.bb,
        ex,
        exOpp,

        ...rates,
        exPct: computeExPct(ex, exOpp),

        pitchesOutOfZone,
        swingsOutOfZone,
        heartPitches,
        heartSwings,
        totalPitches,
        poorDecisions,
        qualityAbs,
        ...plateDisciplineRates,
      },
    });
  }

  revalidatePath("/admin/players");
  redirect("/admin/players");
}

/**
 * Pitching counterpart to addBulkFallStatEntries — one PitchingGameEntry
 * per pitcher marked "Played", sharing a single opponent/date/entered-by.
 * Rate handling matches the single-outing form: WHIP always auto-
 * calculates from IP/H/BB; ERA only if ER was actually entered for that
 * row (blank stays null, never a guessed 0.00); BAA/K-BB% only if Batters
 * Faced was entered (same no-guessing reasoning). Zone%/Chase%/Whiff% get
 * pulled in automatically from that pitcher's Trackman CSV data on this
 * same gameDate, if any was already uploaded — same as the single-outing
 * form. No per-row override here either — same reasoning as the hitting
 * bulk action.
 */
export async function addBulkPitchingEntries(formData: FormData) {
  await requireAdmin();

  const opponentLabel = String(formData.get("opponentLabel") ?? "").trim();
  const gameDate = new Date(String(formData.get("gameDate")));
  const enteredBy = String(formData.get("enteredBy") ?? "").trim() || null;
  const { start, end } = utcDayRange(gameDate);

  const players = await prisma.player.findMany({ where: { active: true }, select: { id: true } });

  for (const player of players) {
    if (formData.get(`played_${player.id}`) !== "on") continue;

    const outsRecorded = inningsToOuts(num(formData, `ipWhole_${player.id}`), num(formData, `ipPartial_${player.id}`));
    const hits = num(formData, `hits_${player.id}`);
    const walks = num(formData, `walks_${player.id}`);
    const strikeouts = num(formData, `strikeouts_${player.id}`);
    const hitBatters = num(formData, `hitBatters_${player.id}`);
    const sacrificesAllowed = num(formData, `sacrificesAllowed_${player.id}`);
    const battersFaced = optNum(formData, `battersFaced_${player.id}`);
    const earnedRuns = optNum(formData, `earnedRuns_${player.id}`);
    const { whip, era } = computeManualPitchingRates(outsRecorded, hits, walks, earnedRuns);

    const trackmanEvents = await prisma.pitcherPitchEvent.findMany({
      where: { playerId: player.id, sessionDate: { gte: start, lt: end } },
      select: { isSwing: true, isMiss: true, isChase: true, isInZone: true },
    });
    const zoneCounts = aggregatePitcherZoneCounts(trackmanEvents);

    const { baa, kbbPct, zonePct, chasePct, whiffPct } = computePitchingRates({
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

    await prisma.pitchingGameEntry.create({
      data: {
        playerId: player.id,
        opponentLabel,
        gameDate,
        enteredBy,
        appearances: Math.max(1, num(formData, `appearances_${player.id}`) || 1),

        outsRecorded,
        hits,
        doublesAllowed: num(formData, `doublesAllowed_${player.id}`),
        triplesAllowed: num(formData, `triplesAllowed_${player.id}`),
        homeRunsAllowed: num(formData, `homeRunsAllowed_${player.id}`),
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

        whip,
        era,
        baa,
        kbbPct,
        zonePct,
        chasePct,
        whiffPct,
      },
    });
  }

  revalidatePath("/admin/players");
  redirect("/admin/players");
}
