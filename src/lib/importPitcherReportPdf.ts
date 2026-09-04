import { PDFParse } from "pdf-parse";
import { prisma } from "@/lib/prisma";
import { resolvePlayerByDisplayName } from "@/lib/playerMatching";
import { computePitchingRates, inningsToOuts } from "@/lib/pitchingStats";
import { normalizePitchType } from "@/lib/trackman";

/**
 * Parses a Trackman "Post Game Pitcher" PDF report — a per-outing summary,
 * not a raw pitch log — directly into pitching_game_entries (the box score)
 * and pitcher_pitch_type_sessions (the "Current" row of the Pitch Metrics
 * table, one row per pitch type). There's no plate_x/z in this format, so
 * it can't feed the heat map the way a Trackman CSV export can.
 *
 * Deliberately uses only pdf-parse's getText() (plain text layer), not
 * getTable(). getTable() goes through pdfjs-dist's rendering/geometry code,
 * which needs a browser DOMMatrix that plain Node doesn't provide — that
 * crashed in production ("DOMMatrix is not defined") even though it worked
 * in every environment this was tested in locally, which made it
 * unreliable enough to avoid rather than chase further. getText() is pure
 * text-layer extraction with no rendering involved, confirmed to work
 * everywhere.
 *
 * Layout notes (reverse-engineered from two sample reports, Fay/Heiberger):
 * - The Game Stat Line section is a clean, fixed-order alternation of
 *   label/value lines: IP, Pitches, BF, Hits, Strikeouts, Walks, Runs,
 *   f~Strike, FPS-Out, A3P, A3P-Out, then a trailing unlabeled "Usage"
 *   with no value.
 * - The Pitch Metrics section is messier: pdf-parse emits text nodes in
 *   the PDF's internal drawing order, not reading order, so column-header
 *   words (Pitch, Usages, Time, "Pitch Metrics", Both, Results, LHH, RHH,
 *   Velocity, Spin, Ind. VB, H.Break, Rel Ht., Exten., Tilt, VAA, Zone,
 *   Whiff) end up interleaved with the pitch-type names — and *how* they
 *   interleave differs between reports (confirmed: Fay's report keeps them
 *   together in one block; Heiberger's splits Zone/Whiff away into the
 *   Current/Season/Difference label run instead). The actual numeric data
 *   block, however, is reliably clean and contiguous in both samples: N
 *   pitch types x 3 rows (Current/Season/Difference) x 13 metric columns
 *   (Both%, LHH%, RHH%, Velocity, Spin, Ind.VB, H.Break, Rel Ht., Exten.,
 *   Tilt, VAA, Zone%, Whiff%), laid out column-major.
 * - So rather than assume a fixed position for where pitch names end and
 *   numbers begin, every line gets classified: known header vocabulary (or
 *   a Current/Season/Difference label) is discarded, a number/percentage
 *   is collected as data, and anything else encountered before the first
 *   number is taken as a pitch-type name. Only the "Current" (this outing)
 *   rows are used; Season/Difference are ignored since the app computes
 *   its own season-to-date from all entries.
 * - The report has no earned-vs-unearned run split, so earnedRuns is set
 *   equal to runs — a documented assumption, editable later if wrong.
 */

const HEADER_VOCAB = new Set([
  "Pitch",
  "Usages",
  "Time",
  "Pitch Metrics",
  "Both",
  "Results",
  "LHH",
  "RHH",
  "Velocity",
  "Spin",
  "Ind. VB",
  "H.Break",
  "Rel Ht.",
  "Exten.",
  "Tilt",
  "VAA",
  "Zone",
  "Whiff",
]);
const ROW_LABELS = new Set(["Current", "Season", "Difference"]);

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
  return new Date(Date.UTC(year, mm - 1, dd));
}

function isNoiseLine(line: string): boolean {
  const parts = line
    .split("\t")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return true;
  return parts.every((p) => HEADER_VOCAB.has(p) || ROW_LABELS.has(p));
}

function isNumericLine(line: string): boolean {
  const normalized = normalize(line).trim();
  // A plain number/percentage, or the Tilt column's clock-face format
  // (e.g. "1:30", "-00:15") — Tilt itself isn't extracted, but its values
  // still need to count as data to keep the other columns' positions
  // aligned in the flat, column-major value array.
  return /^-?\d+(\.\d+)?%?$/.test(normalized) || /^[+-]?\d{1,2}:\d{2}$/.test(normalized);
}

interface PitchMetricsBlock {
  pitchNames: string[];
  numericValues: string[];
}

/** Classifies each line as noise, a pitch-type name, or numeric data — see file header for why. */
function parsePitchMetricsBlock(lines: string[]): PitchMetricsBlock {
  const pitchNames: string[] = [];
  const numericValues: string[] = [];
  let collectingNumbers = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (isNumericLine(line)) {
      collectingNumbers = true;
      numericValues.push(line);
      continue;
    }

    if (isNoiseLine(line)) continue;

    if (!collectingNumbers) {
      pitchNames.push(line);
    }
    // A non-noise, non-numeric line encountered *after* numbers have
    // started (e.g. the trailing "<Name> - Post Game Pitcher" line, or
    // page-2 content) ends this block.
    else break;
  }

  return { pitchNames, numericValues };
}

export async function importPitcherReportPdf(params: {
  filename: string;
  buffer: Buffer;
  uploadedBy?: string;
  opponentLabel?: string;
  gameDate?: Date;
}) {
  const { filename, buffer, uploadedBy, opponentLabel, gameDate } = params;

  const parser = new PDFParse({ data: buffer });
  const rawText = normalize((await parser.getText()).text);
  const lines = rawText.split("\n").map((l) => l.trim());

  const nameDateMatch = rawText.match(/([A-Za-z.'\- ]+?)\s*-\s*Post Game Pitcher\s*Date:\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/);
  if (!nameDateMatch) {
    throw new Error("This doesn't look like a Trackman Post Game Pitcher report (couldn't find a player name/date header).");
  }
  const displayName = nameDateMatch[1].trim();
  // The report's own date is used unless the admin supplied one explicitly.
  const sessionDate = gameDate ?? parseReportDate(nameDateMatch[2]);

  const statLineIdx = lines.indexOf("Game Stat Line");
  const usageIdx = lines.indexOf("Usage", statLineIdx);
  if (statLineIdx === -1 || usageIdx === -1 || usageIdx <= statLineIdx) {
    throw new Error("Could not find the Game Stat Line section in this PDF.");
  }
  // Fixed order: IP, Pitches, BF, Hits, Strikeouts, Walks, Runs, then three
  // percentage columns not stored here — see file header.
  const statValues = lines.slice(statLineIdx + 1, usageIdx).filter((_, i) => i % 2 === 1);
  const [ipStr, pitchesStr, bfStr, hitsStr, strikeoutsStr, walksStr, runsStr] = statValues;
  if (!ipStr) {
    throw new Error("Game Stat Line section in this PDF didn't match the expected layout.");
  }

  const [ipWhole, ipPartial] = ipStr.split(".").map((s) => Number(s) || 0);
  const outsRecorded = inningsToOuts(ipWhole, ipPartial);
  const pitches = toNum(pitchesStr);
  const battersFaced = toNum(bfStr);
  const hits = toNum(hitsStr) ?? 0;
  const strikeouts = toNum(strikeoutsStr) ?? 0;
  const walks = toNum(walksStr) ?? 0;
  const runs = toNum(runsStr) ?? 0;
  const earnedRuns = runs; // no earned/unearned split in this report format

  const { pitchNames, numericValues } = parsePitchMetricsBlock(lines.slice(usageIdx + 1));
  const pitchTypeCount = pitchNames.length;
  const rowsPerPitch = 3; // Current, Season, Difference
  const totalRows = pitchTypeCount * rowsPerPitch;

  if (pitchTypeCount === 0 || numericValues.length !== PITCH_METRIC_COLUMNS.length * totalRows) {
    throw new Error(
      `Pitch Metrics section in this PDF didn't match the expected layout (found ${pitchTypeCount} pitch type(s), ${numericValues.length} numbers, expected ${PITCH_METRIC_COLUMNS.length * totalRows}).`
    );
  }

  const valueAt = (columnIndex: number, rowIndex: number) => numericValues[columnIndex * totalRows + rowIndex];

  const pitchTypeMetrics = Array.from({ length: pitchTypeCount }, (_, p) => {
    const row = p * rowsPerPitch; // "Current" row for this pitch type
    const col = (name: (typeof PITCH_METRIC_COLUMNS)[number]) => valueAt(PITCH_METRIC_COLUMNS.indexOf(name), row);
    return {
      pitchType: normalizePitchType(pitchNames[p]) ?? pitchNames[p],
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
      sourceFile: new Uint8Array(buffer),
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

  const resolvedOpponentLabel = opponentLabel?.trim() || `Opponent unknown (PDF report, ${nameDateMatch[2]})`;

  await prisma.pitchingGameEntry.create({
    data: {
      playerId: player.id,
      opponentLabel: resolvedOpponentLabel,
      gameDate: sessionDate,
      enteredBy: uploadedBy ?? null,
      importBatchId: batch.id,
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
      data: { playerId: player.id, importBatchId: batch.id, sessionDate, opponentLabel: resolvedOpponentLabel, ...metrics },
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
