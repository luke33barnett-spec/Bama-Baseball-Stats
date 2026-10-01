import { Player } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseCsv } from "@/lib/csv";
import { resolvePlayerByDisplayName } from "@/lib/playerMatching";
import { FallStatCounts, computeRates, computeExPct, computePlateDisciplineRates } from "@/lib/fallStats";

const SHEET_SYNC_LABEL = "Season to date (Google Sheet)";
const SHEET_SYNC_ENTERED_BY = "Google Sheet sync";

function findHeaderRow(rows: string[][]): { headerIdx: number; headers: string[] } {
  for (let i = 0; i < rows.length; i++) {
    if ((rows[i][0] ?? "").trim().toLowerCase() === "player") {
      return { headerIdx: i, headers: rows[i].map((h) => h.trim()) };
    }
  }
  throw new Error("Couldn't find a header row (expected a column named \"Player\")");
}

/** First matching column only — the Totals sheet repeats "PA" later on for its wOBA section. */
function colIndex(headers: string[], name: string): number {
  const lower = name.toLowerCase();
  return headers.findIndex((h) => h.toLowerCase() === lower);
}

function numAt(row: string[], idx: number): number {
  if (idx < 0) return 0;
  const raw = (row[idx] ?? "").trim().replace(/,/g, "");
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

function dataRows(rows: string[][], headerIdx: number, playerIdx: number): { row: string[]; name: string }[] {
  const out: { row: string[]; name: string }[] = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    const name = (row[playerIdx] ?? "").trim();
    if (!name || /^totals?$/i.test(name)) break;
    out.push({ row, name });
  }
  return out;
}

export interface TotalsRow {
  name: string;
  pa: number;
  ab: number;
  r: number;
  h: number;
  doubles: number;
  triples: number;
  hr: number;
  rbi: number;
  bb: number;
  so: number;
  sb: number;
  cs: number;
  po: number;
  hbp: number;
  sac: number;
  ex: number;
  exOpp: number;
}

/**
 * Parses the "Offensive Stats - Totals" sheet export: one row per hitter
 * ("First Last"), season-to-date counting stats. Rate columns (AVG, EX %,
 * BB/K, etc.) are ignored on purpose — we recompute them from the counts
 * via computeRates/computeExPct rather than trust the sheet's own formulas.
 */
export function parseTotalsCsv(csvText: string): TotalsRow[] {
  const rows = parseCsv(csvText);
  const { headerIdx, headers } = findHeaderRow(rows);
  const idx = {
    player: colIndex(headers, "Player"),
    pa: colIndex(headers, "PA"),
    ab: colIndex(headers, "AB"),
    r: colIndex(headers, "R"),
    h: colIndex(headers, "H"),
    doubles: colIndex(headers, "2B"),
    triples: colIndex(headers, "3B"),
    hr: colIndex(headers, "HR"),
    rbi: colIndex(headers, "RBI"),
    bb: colIndex(headers, "BB"),
    so: colIndex(headers, "SO"),
    sb: colIndex(headers, "SB"),
    cs: colIndex(headers, "CS"),
    po: colIndex(headers, "PO"),
    hbp: colIndex(headers, "HBP"),
    sac: colIndex(headers, "SAC"),
    ex: colIndex(headers, "EX"),
    exOpp: colIndex(headers, "EX OPP"),
  };

  return dataRows(rows, headerIdx, idx.player).map(({ row, name }) => ({
    name,
    pa: numAt(row, idx.pa),
    ab: numAt(row, idx.ab),
    r: numAt(row, idx.r),
    h: numAt(row, idx.h),
    doubles: numAt(row, idx.doubles),
    triples: numAt(row, idx.triples),
    hr: numAt(row, idx.hr),
    rbi: numAt(row, idx.rbi),
    bb: numAt(row, idx.bb),
    so: numAt(row, idx.so),
    sb: numAt(row, idx.sb),
    cs: numAt(row, idx.cs),
    po: numAt(row, idx.po),
    hbp: numAt(row, idx.hbp),
    sac: numAt(row, idx.sac),
    ex: numAt(row, idx.ex),
    exOpp: numAt(row, idx.exOpp),
  }));
}

export interface QabRow {
  name: string;
  pitchesOutOfZone: number;
  swingsOutOfZone: number;
  heartPitches: number;
  heartSwings: number;
  totalPitches: number;
  poorDecisions: number;
  qualityAbs: number;
}

/**
 * Parses the "Offensive Stats - QAB" sheet export: one row per hitter, named
 * by last name only ("Taylor, E." when two hitters share a last name). Maps
 * the sheet's "Takes OOZ"/"Total OOZ" pair to our pitchesOutOfZone (= Total
 * OOZ) / swingsOutOfZone (= Total OOZ - Takes OOZ, i.e. the chases) — hand-
 * verified against the sheet's own Chase Rate column. "Heart Total" maps
 * straight to heartPitches.
 */
export function parseQabCsv(csvText: string): QabRow[] {
  const rows = parseCsv(csvText);
  const { headerIdx, headers } = findHeaderRow(rows);
  const idx = {
    player: colIndex(headers, "Player"),
    takesOoz: colIndex(headers, "Takes OOZ"),
    totalOoz: colIndex(headers, "Total OOZ"),
    heartSwings: colIndex(headers, "Heart Swings"),
    heartTotal: colIndex(headers, "Heart Total"),
    poorDecisions: colIndex(headers, "Poor Decisions"),
    totalPitches: colIndex(headers, "Total Pitches"),
    qab: colIndex(headers, "QAB"),
  };

  return dataRows(rows, headerIdx, idx.player).map(({ row, name }) => {
    const totalOoz = numAt(row, idx.totalOoz);
    const takesOoz = numAt(row, idx.takesOoz);
    return {
      name,
      pitchesOutOfZone: totalOoz,
      swingsOutOfZone: totalOoz - takesOoz,
      heartPitches: numAt(row, idx.heartTotal),
      heartSwings: numAt(row, idx.heartSwings),
      totalPitches: numAt(row, idx.totalPitches),
      poorDecisions: numAt(row, idx.poorDecisions),
      qualityAbs: numAt(row, idx.qab),
    };
  });
}

/** "Taylor, E." -> { lastName: "Taylor", firstInitial: "E" }; "Rhine" -> { lastName: "Rhine", firstInitial: null }. */
function parseQabName(raw: string): { lastName: string; firstInitial: string | null } {
  if (raw.includes(",")) {
    const [last, firstPart] = raw.split(",").map((s) => s.trim());
    const initial = (firstPart ?? "").replace(/\.$/, "").trim();
    return { lastName: last ?? raw, firstInitial: initial || null };
  }
  return { lastName: raw.trim(), firstInitial: null };
}

/** Matches a QAB row to one of the players already resolved from the Totals sheet — never auto-creates, since a last-name-only row has nothing to create a player record from. */
function resolveQabPlayer(raw: string, byLastName: Map<string, Player[]>): Player | null {
  const { lastName, firstInitial } = parseQabName(raw);
  const candidates = byLastName.get(lastName.toLowerCase()) ?? [];
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1 && firstInitial) {
    const narrowed = candidates.filter((p) => p.firstName.toLowerCase().startsWith(firstInitial.toLowerCase()));
    if (narrowed.length === 1) return narrowed[0];
  }
  return null;
}

export interface SheetSyncResult {
  matched: string[];
  createdPlayers: string[];
  unmatchedQab: string[];
  errors: { row: string; message: string }[];
}

/**
 * Full hitter sync from the two sheets: every Totals row becomes exactly
 * one FallStatEntry per player, replacing whatever entries that player had
 * before (deleted then recreated in the same transaction). This is
 * deliberate, not additive — since the move to live sheet sync, the sheet
 * *is* the hitter's season line, and HittingSection sums every FallStatEntry
 * a player has into "season to date"; keeping old per-scrimmage rows around
 * next to a season-cumulative row would double-count. QAB data is optional
 * per player (qabCsv as a whole is optional) — a hitter with no QAB match
 * just gets null plate-discipline fields, same as a manually-entered row
 * that skipped them.
 */
export async function syncHittersFromSheets(totalsCsv: string, qabCsv: string | null): Promise<SheetSyncResult> {
  const totalsRows = parseTotalsCsv(totalsCsv);
  if (totalsRows.length === 0) {
    throw new Error("No hitter rows found in the Totals sheet — check it has a \"Player\" header column.");
  }
  const qabRows = qabCsv ? parseQabCsv(qabCsv) : [];

  const result: SheetSyncResult = { matched: [], createdPlayers: [], unmatchedQab: [], errors: [] };

  const resolved: { player: Player; row: TotalsRow }[] = [];
  for (const row of totalsRows) {
    try {
      const { player, created } = await resolvePlayerByDisplayName(row.name);
      if (created) result.createdPlayers.push(row.name);
      resolved.push({ player, row });
    } catch (err) {
      result.errors.push({ row: row.name, message: err instanceof Error ? err.message : String(err) });
    }
  }

  const byLastName = new Map<string, Player[]>();
  for (const { player } of resolved) {
    const key = player.lastName.toLowerCase();
    if (!byLastName.has(key)) byLastName.set(key, []);
    byLastName.get(key)!.push(player);
  }

  const qabByPlayerId = new Map<string, QabRow>();
  for (const qrow of qabRows) {
    const player = resolveQabPlayer(qrow.name, byLastName);
    if (!player) {
      result.unmatchedQab.push(qrow.name);
      continue;
    }
    qabByPlayerId.set(player.id, qrow);
  }

  for (const { player, row } of resolved) {
    try {
      const counts: FallStatCounts = {
        pa: row.pa,
        ab: row.ab,
        h: row.h,
        doubles: row.doubles,
        triples: row.triples,
        hr: row.hr,
        bb: row.bb,
        hbp: row.hbp,
        sac: row.sac,
        so: row.so,
      };
      const rates = computeRates(counts);
      const exPct = computeExPct(row.ex, row.exOpp);

      const qab = qabByPlayerId.get(player.id);
      const plateCounts = qab
        ? {
            pitchesOutOfZone: qab.pitchesOutOfZone,
            swingsOutOfZone: qab.swingsOutOfZone,
            heartPitches: qab.heartPitches,
            heartSwings: qab.heartSwings,
            totalPitches: qab.totalPitches,
            poorDecisions: qab.poorDecisions,
            qualityAbs: qab.qualityAbs,
          }
        : {
            pitchesOutOfZone: null,
            swingsOutOfZone: null,
            heartPitches: null,
            heartSwings: null,
            totalPitches: null,
            poorDecisions: null,
            qualityAbs: null,
          };
      const plateRates = computePlateDisciplineRates({ ...plateCounts, pa: counts.pa });

      await prisma.$transaction([
        prisma.fallStatEntry.deleteMany({ where: { playerId: player.id } }),
        prisma.fallStatEntry.create({
          data: {
            playerId: player.id,
            scrimmageLabel: SHEET_SYNC_LABEL,
            gameDate: new Date(),
            enteredBy: SHEET_SYNC_ENTERED_BY,

            pa: counts.pa,
            ab: counts.ab,
            r: row.r,
            h: counts.h,
            doubles: counts.doubles,
            triples: counts.triples,
            hr: counts.hr,
            rbi: row.rbi,
            so: counts.so,
            sb: row.sb,
            cs: row.cs,
            po: row.po,
            hbp: counts.hbp,
            sac: counts.sac,
            bb: counts.bb,
            ex: row.ex,
            exOpp: row.exOpp,

            ...rates,
            exPct,

            ...plateCounts,
            ...plateRates,
          },
        }),
      ]);

      result.matched.push(`${player.firstName} ${player.lastName}`);
    } catch (err) {
      result.errors.push({ row: row.name, message: err instanceof Error ? err.message : String(err) });
    }
  }

  return result;
}
