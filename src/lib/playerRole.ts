/**
 * Decides which profile sections (hitting / pitching) a player should show.
 * A player is two-way only if there's real signal on both sides — most
 * players should show exactly one section, not an empty placeholder for a
 * role they don't play.
 *
 * Signal, in order of trust: explicit position tag (e.g. "INF/RHP") beats
 * everything since a coach set it deliberately; failing that, a Trackman ID
 * for that role, or any actual data (manual entries or CSV-derived rows).
 * A brand new player with none of that defaults to hitting-only, matching
 * how players get added here (roster/CSV-batting first).
 */

const PITCHER_TOKENS = new Set(["P", "RHP", "LHP"]);
const HITTER_TOKENS = new Set(["INF", "OF", "C", "DH", "UTL", "1B", "2B", "3B", "SS"]);

export interface PlayerRoleInputs {
  position: string | null;
  trackmanId: string | null;
  trackmanPitcherId: string | null;
  hasHittingData: boolean;
  hasPitchingData: boolean;
}

/**
 * Which bulk-entry tab(s) a player belongs in, from position alone (no
 * data-presence signal — bulk entry shouldn't need to query every stat
 * table for every active player just to decide who shows where). Position
 * not set or not recognized falls back to showing the player in both tabs
 * rather than silently hiding them from one.
 */
export function classifyByPosition(position: string | null): { isHitter: boolean; isPitcher: boolean } {
  const tokens = (position ?? "")
    .split("/")
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);

  if (tokens.length === 0) return { isHitter: true, isPitcher: true };

  const isPitcher = tokens.some((t) => PITCHER_TOKENS.has(t));
  const isHitter = tokens.some((t) => HITTER_TOKENS.has(t));

  if (!isPitcher && !isHitter) return { isHitter: true, isPitcher: true };
  return { isHitter, isPitcher };
}

export function classifyPlayerRole({
  position,
  trackmanId,
  trackmanPitcherId,
  hasHittingData,
  hasPitchingData,
}: PlayerRoleInputs): { showHitting: boolean; showPitching: boolean } {
  const tokens = (position ?? "")
    .split("/")
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);

  const positionSaysPitcher = tokens.some((t) => PITCHER_TOKENS.has(t));
  const positionSaysHitter = tokens.some((t) => HITTER_TOKENS.has(t));

  let showPitching = positionSaysPitcher || !!trackmanPitcherId || hasPitchingData;
  let showHitting = positionSaysHitter || !!trackmanId || hasHittingData;

  if (!showPitching && !showHitting) showHitting = true;

  return { showHitting, showPitching };
}
