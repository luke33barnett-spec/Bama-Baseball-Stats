"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";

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
