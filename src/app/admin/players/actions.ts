"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";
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
 * Loads ROSTER_2026, matching each entry to an existing player. Jersey
 * number is checked first — it's unambiguous and unaffected by a name
 * transcription fix, so if a name gets corrected here later, re-running
 * this corrects the existing player record in place (jersey number still
 * matches) instead of leaving the old misspelled one behind and creating a
 * duplicate. Falls back to last-name match for a player not yet touched by
 * a roster import (e.g. one auto-created from a Trackman upload). Anyone
 * with no match gets a new player record. Safe to re-run.
 */
export async function importRoster2026() {
  await requireAdmin();

  let created = 0;
  let updated = 0;

  for (const entry of ROSTER_2026) {
    const existing =
      (await prisma.player.findFirst({ where: { jerseyNumber: entry.jerseyNumber } })) ??
      (await prisma.player.findFirst({ where: { lastName: { equals: entry.lastName, mode: "insensitive" } } }));

    if (existing) {
      await prisma.player.update({
        where: { id: existing.id },
        data: {
          firstName: entry.firstName,
          lastName: entry.lastName,
          jerseyNumber: entry.jerseyNumber,
          position: entry.position,
          classYear: entry.classYear,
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
          position: entry.position,
          classYear: entry.classYear,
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
