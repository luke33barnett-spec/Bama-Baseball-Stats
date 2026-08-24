import { Player } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { defaultPasswordFor, generateLoginIdentifier, hashPassword } from "@/lib/players";

/**
 * Matches a "Last, First" (or already-split) name to an existing player,
 * tolerating a first-name spelling mismatch (a CSV's "Johnny" vs the
 * roster's "John") so it doesn't create a duplicate. Tries an exact
 * first+last match first; if that misses, falls back to last name alone —
 * but only when the last name is unique on the roster, so two unrelated
 * players who happen to share a last name (e.g. two Smiths) never get
 * silently merged.
 */
export async function resolveByName(firstName: string, lastName: string): Promise<Player | null> {
  const exact = await prisma.player.findFirst({
    where: {
      lastName: { equals: lastName, mode: "insensitive" },
      firstName: { equals: firstName, mode: "insensitive" },
    },
  });
  if (exact) return exact;

  const sameLastName = await prisma.player.findMany({
    where: { lastName: { equals: lastName, mode: "insensitive" } },
  });
  return sameLastName.length === 1 ? sameLastName[0] : null;
}

export function splitLastCommaFirst(fullName: string): { firstName: string; lastName: string } {
  const [lastNameRaw, firstNameRaw] = fullName.split(",").map((s) => s.trim());
  return { lastName: lastNameRaw ?? fullName, firstName: firstNameRaw ?? "" };
}

async function createPlayer(
  firstName: string,
  lastName: string,
  extra: { trackmanId?: string; trackmanPitcherId?: string }
): Promise<Player> {
  const loginIdentifier = await generateLoginIdentifier(lastName, null);
  const passwordHash = await hashPassword(defaultPasswordFor(lastName));
  return prisma.player.create({
    data: { firstName, lastName, loginIdentifier, passwordHash, ...extra },
  });
}

/** Matches (and backfills trackman_id) or creates a player for a batter row. */
export async function resolveBatter(batterId: string, fullName: string): Promise<{ player: Player; created: boolean }> {
  const byTrackmanId = await prisma.player.findUnique({ where: { trackmanId: batterId } });
  if (byTrackmanId) return { player: byTrackmanId, created: false };

  const { firstName, lastName } = splitLastCommaFirst(fullName);
  const byName = await resolveByName(firstName, lastName);
  if (byName) {
    const updated = await prisma.player.update({ where: { id: byName.id }, data: { trackmanId: batterId } });
    return { player: updated, created: false };
  }

  const created = await createPlayer(firstName, lastName, { trackmanId: batterId });
  return { player: created, created: true };
}

/**
 * Matches (and backfills trackman_pitcher_id) or creates a player for a
 * pitcher CSV row. Previously this deliberately never created a new player,
 * since a Trackman scrimmage export tags anyone who throws a pitch as a
 * "pitcher" — including a coach or position player throwing BP — and that
 * risked polluting the roster. Auto-creating is now preferred instead, to
 * make sure a real pitcher who isn't on the roster yet doesn't get silently
 * dropped from the numbers; a stray coach/BP entry this creates can be
 * cleaned up with the Delete Player button same as any other duplicate.
 */
export async function resolvePitcher(pitcherId: string, fullName: string): Promise<{ player: Player; created: boolean }> {
  const byTrackmanId = await prisma.player.findUnique({ where: { trackmanPitcherId: pitcherId } });
  if (byTrackmanId) return { player: byTrackmanId, created: false };

  const { firstName, lastName } = splitLastCommaFirst(fullName);
  const byName = await resolveByName(firstName, lastName);
  if (byName) {
    const updated = await prisma.player.update({ where: { id: byName.id }, data: { trackmanPitcherId: pitcherId } });
    return { player: updated, created: false };
  }

  const created = await createPlayer(firstName, lastName, { trackmanPitcherId: pitcherId });
  return { player: created, created: true };
}

/**
 * Matches or creates a player from a plain "First Last" name (as used in a
 * Post Game Pitcher PDF report, rather than a CSV's "Last, First"). No
 * Trackman ID is available from this source, so this only matches by name
 * (same tolerant/ambiguity-safe logic as above) or creates a bare record.
 */
export async function resolvePlayerByDisplayName(displayName: string): Promise<{ player: Player; created: boolean }> {
  const parts = displayName.trim().split(/\s+/);
  const lastName = parts[parts.length - 1] ?? displayName;
  const firstName = parts.slice(0, -1).join(" ");

  const byName = await resolveByName(firstName, lastName);
  if (byName) return { player: byName, created: false };

  const created = await createPlayer(firstName, lastName, {});
  return { player: created, created: true };
}
