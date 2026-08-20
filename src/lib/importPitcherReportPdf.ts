import { PDFParse } from "pdf-parse";
import { prisma } from "@/lib/prisma";
import { resolvePlayerByDisplayName } from "@/lib/playerMatching";
import { computePitchingRates, inningsToOuts } from "@/lib/pitchingStats";

/**
 * Parses a Trackman "Post Game Pitcher" PDF report — a per-outing summary,
 * not a raw pitch log — directly into pitching_game_entries (the box score)
 * and pitcher_pitch_type_sessions (the "Current" row of the Pitch Metrics
 * table, one row per pitch type). There's no plate_x/z in this format, so
 * it can't feed the heat map the way a Trackman CSV export can.
 *
 * Layout notes (reverse-engineered from two sample reports, Fay/Heiberger):
 * - pdf-parse's getTable() finds two single-column tables on page 1: one
 *   row of labels then one row of values for the Game Stat Line, and the
 *   same shape for Pitch Metrics — except the Pitch Metrics *value* row
 *   packs everything together: N pitch-type names, then 3N row labels
 *   (Current/Season/Difference per pitch type), then 13*3N numbers laid
 *   out column-major across 13 metric columns (Both%, LHH%, RHH%,
 *   Velocity, Spin, Ind.VB, H.Break, Rel Ht., Exten., Tilt, VAA, Zone,
 *   Whiff). Total token count is always 43*N, which is how N gets
 *   recovered without needing to count pitch-type names directly.
 * - Only the "Current" (this outing) rows are used; Season/Difference are
 *   ignored since the app computes its own season-to-date from all
 *   entries.
 * - The report has no earned-vs-unearned run split, so earnedRuns is set
 *   equal to runs — a documented assumption, editable later if wrong.
 */

const PITCH_METRIC_COLUMNS = [
  "both",
  "lhh",
  "rhh",
  "velocity",
  "spin",
  "inducedVertBreak",
  "horzBreak",
  "releaseHeight",
  "extension",
  "tilt",
  "vaa",
  "zone",
  "whiff",
] as const;

function normalize(text: string): string {
  return text.replace(/−/g, "-");
}

function toNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = normalize(raw).replace(/%/g, "").trim();
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toPct(raw: string | undefined): number | null {
  const n = toNum(raw);
  return n === null ? null : Math.round((n / 100) * 1000) / 1000;
}

function parseReportDate(mmddyy: string): Date {
  const [mm, dd, yy] = mmddyy.split("/").map((s) => Number(s));
  const year = yy < 100 ? 2000 + yy : yy;
  return new Date(year, mm - 1, dd);
}

function findTableByHeaderPrefix(pages: { tables: string[][][] }[], prefix: string): string[][] | null {
  for (const page of pages) {
    for (const table of page.tables ?? []) {
      if (table[0]?.[0]?.startsWith(prefix)) return table;
    }
  }
  return null;
}

export async function importPitcherReportPdf(params: { filename: string; buffer: Buffer; uploadedBy?: string }) {
  const { filename, buffer, uploadedBy } = params;

  const parser = new PDFParse({ data: buffer });
  const text = normalize((await parser.getText()).text);
  const tableResult = await parser.getTable();

  const nameDateMatch = text.match(/([A-Za-z.'\- ]+?)\s*-\s*Post Game Pitcher\s*Date:\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/);
  if (!nameDateMatch) {
    throw new Error("This doesn't look like a Trackman Post Game Pitcher report (couldn't find a player name/date header).");
  }
  const displayName = nameDateMatch[1].trim();
  const sessionDate = parseReportDate(nameDateMatch[2]);

  const statLineTable = findTableByHeaderPrefix(tableResult.pages, "Game Stat Line");
  const pitchMetricsTable = findTableByHeaderPrefix(tableResult.pages, "Pitch\nUsages");
  if (!statLineTable || !pitchMetricsTable) {
    throw new Error("Could not find the Game Stat Line / Pitch Metrics tables in this PDF.");
  }

  const [ipStr, pitchesStr, bfStr, hitsStr, strikeoutsStr, walksStr, runsStr] = statLineTable[1][0].split("\n");
  const [ipWhole, ipPartial] = ipStr.split(".").map((s) => Number(s) || 0);
  const outsRecorded = inningsToOuts(ipWhole, ipPartial);
  const pitches = toNum(pitchesStr);
  const battersFaced = toNum(bfStr);
  const hits = toNum(hitsStr) ?? 0;
  const strikeouts = toNum(strikeoutsStr) ?? 0;
  const walks = toNum(walksStr) ?? 0;
  const runs = toNum(runsStr) ?? 0;
  const earnedRuns = runs; // no earned/unearned split in this report format

  const dataTokens = pitchMetricsTable[1][0].split("\n");
  const pitchTypeCount = dataTokens.length / 43;
  if (!Number.isInteger(pitchTypeCount) || pitchTypeCount <= 0) {
    throw new Error("Pitch Metrics table in this PDF didn't match the expected layout — can't parse pitch-type rows.");
  }

  const pitchNames = dataTokens.slice(0, pitchTypeCount);
  const numericValues = dataTokens.slice(4 * pitchTypeCount);
  const rowsPerPitch = 3; // Current, Season, Difference
  const totalRows = pitchTypeCount * rowsPerPitch;
  const valueAt = (columnIndex: number, rowIndex: number) => numericValues[columnIndex * totalRows + rowIndex];

  const pitchTypeMetrics = Array.from({ length: pitchTypeCount }, (_, p) => {
    const row = p * rowsPerPitch; // "Current" row for this pitch type
    const col = (name: (typeof PITCH_METRIC_COLUMNS)[number]) => valueAt(PITCH_METRIC_COLUMNS.indexOf(name), row);
    return {
      pitchType: pitchNames[p],
      usagePct: toPct(col("both")),
      velocityAvg: toNum(col("velocity")),
      spinRateAvg: toNum(col("spin")),
      inducedVertBreakAvg: toNum(col("inducedVertBreak")),
      horzBreakAvg: toNum(col("horzBreak")),
      releaseHeightAvg: toNum(col("releaseHeight")),
      extensionAvg: toNum(col("extension")),
      vaaAvg: toNum(col("vaa")),
      zonePct: toPct(col("zone")),
      whiffPct: toPct(col("whiff")),
    };
  });

  const batch = await prisma.importBatch.create({
    data: {
      dataType: "pitcher_report_pdf",
      sourceFilename: filename,
      uploadedBy: uploadedBy ?? null,
      rowCount: pitchTypeMetrics.length,
      status: "processed",
    },
  });

  const { player, created } = await resolvePlayerByDisplayName(displayName);

  const rates = computePitchingRates({
    outs: outsRecorded,
    earnedRuns,
    walks,
    hits,
    strikeouts,
    hitBatters: 0,
    sacrificesAllowed: 0,
    battersFaced,
    pitches,
    pitchesInZone: null,
    pitchesOutOfZone: null,
    swings: null,
    swingsOutOfZone: null,
    whiffs: null,
  });

  await prisma.pitchingGameEntry.create({
    data: {
      playerId: player.id,
      opponentLabel: `Imported PDF report (${nameDateMatch[2]})`,
      gameDate: sessionDate,
      enteredBy: uploadedBy ?? null,
      outsRecorded,
      pitches,
      battersFaced,
      hits,
      runs,
      earnedRuns,
      walks,
      strikeouts,
      era: rates.era,
      whip: rates.whip,
      baa: rates.baa,
      kbbPct: rates.kbbPct,
    },
  });

  for (const metrics of pitchTypeMetrics) {
    await prisma.pitcherPitchTypeSession.create({
      data: { playerId: player.id, importBatchId: batch.id, sessionDate, ...metrics },
    });
  }

  return {
    batchId: batch.id,
    playerName: `${player.firstName} ${player.lastName}`,
    playerCreated: created,
    pitchTypesImported: pitchTypeMetrics.length,
    note: "Earned runs assumed equal to runs allowed (this report doesn't distinguish them) — edit if any runs were unearned.",
  };
}
