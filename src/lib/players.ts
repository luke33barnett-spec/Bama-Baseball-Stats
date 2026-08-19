import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

/**
 * Login identifier = lowercase last name, or lastname+jersey if another
 * player already has that last name. Falls back to an incrementing suffix
 * when jersey number isn't known yet (e.g. a player auto-created from a
 * Trackman import, which has no jersey number).
 */
export async function generateLoginIdentifier(lastName: string, jerseyNumber?: number | null): Promise<string> {
  const base = lastName.toLowerCase().replace(/[^a-z]/g, "");
  const existing = await prisma.player.findUnique({ where: { loginIdentifier: base } });
  if (!existing) return base;

  if (jerseyNumber !== undefined && jerseyNumber !== null) {
    return `${base}${jerseyNumber}`;
  }

  let suffix = 2;
  while (await prisma.player.findUnique({ where: { loginIdentifier: `${base}${suffix}` } })) {
    suffix++;
  }
  return `${base}${suffix}`;
}

export function defaultPasswordFor(lastName: string): string {
  return `${lastName.toLowerCase().replace(/[^a-z]/g, "")}123`;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
