import { Client, FileInfo, FileType } from "basic-ftp";
import { promises as fs } from "fs";
import path from "path";
import os from "os";
import { prisma } from "@/lib/prisma";
import { parseCsvRecords } from "@/lib/csv";
import { deriveOpponentLabel, parseTrackmanPitcherRow, parseTrackmanRow } from "@/lib/trackman";
import { importTrackmanCsv } from "@/lib/importTrackman";

const UPLOADED_BY = "trackman-ftp-sync";

/**
 * Diagnostic wrapper: the basic-ftp Client's own timeout (set via
 * `new Client(30000)`) hasn't been firing on the observed hang — every past
 * attempt has run the full 300s until Vercel's own function timeout killed
 * it, never our 30s one. That means the hang is happening somewhere below
 * basic-ftp's own timeout coverage (most likely the raw TCP connect or TLS
 * handshake itself, before any FTP protocol exchange). Racing each phase
 * against its own short timeout here can't cancel a truly stuck socket, but
 * it lets the function return a labeled "which phase never resolved" error
 * well before Vercel's kill — turning a silent 300s timeout into an answer.
 */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`Timed out after ${ms}ms during: ${label}`)), ms)),
  ]);
}

export interface FtpSyncResult {
  seen: number;
  imported: string[];
  skippedAlreadyImported: string[];
  skippedNotIntrasquad: string[];
  errors: { file: string; message: string }[];
}

/**
 * Lists every .csv file under `remoteDir`, recursing into subdirectories —
 * except a "_playerpositioning" file, which each session's CSV folder has
 * alongside the real pitch-by-pitch export. It's a different data shape
 * (player position tracking, not per-pitch Trackman rows) and would just
 * come back empty from parseTrackmanRow/parseTrackmanPitcherRow anyway;
 * skipping it by name avoids downloading and parsing a file we'd throw away.
 */
async function listCsvFilesRecursive(client: Client, remoteDir: string): Promise<string[]> {
  const entries: FileInfo[] = await client.list(remoteDir);
  const results: string[] = [];
  for (const entry of entries) {
    const remotePath = `${remoteDir.replace(/\/$/, "")}/${entry.name}`;
    if (entry.type === FileType.Directory) {
      results.push(...(await listCsvFilesRecursive(client, remotePath)));
    } else if (entry.name.toLowerCase().endsWith(".csv") && !entry.name.toLowerCase().includes("playerpositioning")) {
      results.push(remotePath);
    }
  }
  return results;
}

/**
 * A file counts as "pure intrasquad" only if every team code referenced
 * anywhere in it (the opposing side of every one of our own batter/pitcher
 * rows) is our own team code — i.e. deriveOpponentLabel across the whole
 * file comes back "INTRASQUAD". A single row naming a real opponent makes
 * the whole file a game file, which this sync intentionally leaves alone;
 * game data still goes through the normal admin CSV upload.
 */
export function isPureIntrasquad(csvText: string): boolean {
  const records = parseCsvRecords(csvText);
  const teamCodes: string[] = [];
  for (const record of records) {
    const hitterRow = parseTrackmanRow(record);
    if (hitterRow) teamCodes.push(hitterRow.pitcherTeam);
    const pitcherRow = parseTrackmanPitcherRow(record);
    if (pitcherRow) teamCodes.push(pitcherRow.batterTeam);
  }
  if (teamCodes.length === 0) return false;
  return deriveOpponentLabel(teamCodes) === "INTRASQUAD";
}

/**
 * Connects to the Trackman FTPS drop, walks FTP_REMOTE_DIR (default /v3)
 * for CSVs, and imports any that (a) haven't been imported before, by
 * filename, and (b) are pure intrasquad data. Anything else — a file
 * that's already been imported, or one that contains real opponent rows —
 * is left alone rather than guessed at.
 */
export async function syncTrackmanFtp(): Promise<FtpSyncResult> {
  const host = process.env.FTP_HOST;
  const user = process.env.FTP_USER;
  const password = process.env.FTP_PASSWORD;
  if (!host || !user || !password) {
    throw new Error("FTP_HOST, FTP_USER, and FTP_PASSWORD must be set");
  }
  const port = process.env.FTP_PORT ? Number(process.env.FTP_PORT) : 21;
  const remoteDir = process.env.FTP_REMOTE_DIR || "/v3";

  const result: FtpSyncResult = { seen: 0, imported: [], skippedAlreadyImported: [], skippedNotIntrasquad: [], errors: [] };

  // 30s per control/data-connection operation — well under Vercel's 300s
  // function budget, so a stalled PASV data connection (e.g. the server
  // advertising a passive-mode port unreachable from Vercel's network)
  // fails fast with a clear timeout error instead of eating the whole
  // function timeout in silence.
  const client = new Client(30000);
  try {
    // ftp.trackmanbaseball.com's FTPS cert is self-signed (not issued by a public CA),
    // which is why FileZilla prompts to trust it on first connect and then
    // remembers that choice — there's no equivalent "remember" step for an
    // unattended script, so this trusts it explicitly instead. Safe here
    // because FTP_HOST is a fixed, known, team-controlled endpoint (not
    // user-supplied), so this isn't opening the door to an arbitrary host.
    await withTimeout(
      client.access({ host, port, user, password, secure: true, secureOptions: { rejectUnauthorized: false } }),
      20000,
      "connect + TLS handshake + login"
    );

    const remotePaths = await withTimeout(listCsvFilesRecursive(client, remoteDir), 20000, "listing the remote directory");
    result.seen = remotePaths.length;

    for (const remotePath of remotePaths) {
      const filename = path.posix.basename(remotePath);
      try {
        const alreadyImported = await prisma.importBatch.findFirst({ where: { sourceFilename: filename } });
        if (alreadyImported) {
          result.skippedAlreadyImported.push(filename);
          continue;
        }

        const localPath = path.join(os.tmpdir(), `trackman-sync-${Date.now()}-${filename}`);
        await client.downloadTo(localPath, remotePath);
        const csvText = await fs.readFile(localPath, "utf-8");
        await fs.unlink(localPath).catch(() => {});

        if (!isPureIntrasquad(csvText)) {
          result.skippedNotIntrasquad.push(filename);
          continue;
        }

        await importTrackmanCsv({ filename, csvText, uploadedBy: UPLOADED_BY });
        result.imported.push(filename);
      } catch (err) {
        result.errors.push({ file: filename, message: err instanceof Error ? err.message : String(err) });
      }
    }
  } finally {
    client.close();
  }

  return result;
}
