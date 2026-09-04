"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";
import { normalizePitchType } from "@/lib/trackman";
import { ROSTER_2026 } from "@/lib/roster2026";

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
 * One-time cleanup for data imported before pitch-type casing was
 * normalized at import time (see normalizePitchType in src/lib/trackman.ts)
 * — e.g. "Changeup" and "ChangeUp" showing up as two separate pitch types
 * on a heat map's filter chips. Renames in place; safe to re-run (a no-op
 * once everything's already canonical).
 */
async function renamePitchTypes(rows: { pitchType: string | null }[], rename: (from: string, to: string) => Promise<number>) {
  let renamed = 0;
  for (const { pitchType } of rows) {
    const canonical = normalizePitchType(pitchType);
    if (pitchType && canonical && canonical !== pitchType) {
      renamed += await rename(pitchType, canonical);
    }
  }
  return renamed;
}

export async function normalizePitchTypeCasing() {
  await requireAdmin();

  let renamed = 0;

  renamed += await renamePitchTypes(
    await prisma.pitchEvent.findMany({ where: { pitchType: { not: null } }, select: { pitchType: true }, distinct: ["pitchType"] }),
    async (from, to) => (await prisma.pitchEvent.updateMany({ where: { pitchType: from }, data: { pitchType: to } })).count
  );
  renamed += await renamePitchTypes(
    await prisma.pitcherPitchEvent.findMany({ where: { pitchType: { not: null } }, select: { pitchType: true }, distinct: ["pitchType"] }),
    async (from, to) => (await prisma.pitcherPitchEvent.updateMany({ where: { pitchType: from }, data: { pitchType: to } })).count
  );
  renamed += await renamePitchTypes(
    await prisma.pitcherPitchTypeSession.findMany({ select: { pitchType: true }, distinct: ["pitchType"] }),
    async (from, to) => (await prisma.pitcherPitchTypeSession.updateMany({ where: { pitchType: from }, data: { pitchType: to } })).count
  );

  revalidatePath("/admin/players");
  return { renamed };
}
