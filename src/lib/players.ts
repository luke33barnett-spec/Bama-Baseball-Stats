import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

/**
 * Login identifier = lowercase last name, or lastname+jersey if another
 * active player already has that last name.
 */
export async function generateLoginIdentifier(lastName: string, jerseyNumber: number): Promise<string> {
  const base = lastName.toLowerCase().replace(/[^a-z]/g, "");
  const existing = await prisma.player.findUnique({ where: { loginIdentifier: base } });
  if (!existing) return base;
  return `${base}${jerseyNumber}`;
}

export function defaultPasswordFor(lastName: string): string {
  return `${lastName.toLowerCase().replace(/[^a-z]/g, "")}123`;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
