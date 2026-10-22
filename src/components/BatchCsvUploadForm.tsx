"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { peekCsvDate } from "@/lib/csv";

type FileStatus = "pending" | "uploading" | "done" | "failed" | "skipped";

interface FileEntry {
  file: File;
  date: string | null;
  status: FileStatus;
  error?: string;
  summary?: string;
}

interface CsvUploadResponse {
  rowCount: number;
  warnings: number;
  reportErrors: number;
  playersMatched: string[];
  playersCreated: string[];
}

function sortEntries(entries: FileEntry[]): FileEntry[] {
  return [...entries].sort((a, b) => {
    if (a.date === null && b.date === null) return 0;
    if (a.date === null) return 1; // no detectable date — goes last, flagged for the admin rather than guessed at
    if (b.date === null) return -1;
    return a.date.localeCompare(b.date); // Trackman's Date column is plain YYYY-MM-DD text — sorts correctly as a string
  });
}

function statusLabel(entry: FileEntry): string {
  switch (entry.status) {
    case "pending":
      return entry.date ? entry.date : "no Date column found";
    case "uploading":
      return "Uploading…";
    case "done":
      return entry.summary ?? "Done";
    case "failed":
      return `Failed: ${entry.error}`;
    case "skipped":
      return entry.error ?? "Skipped";
  }
}

function statusColor(entry: FileEntry): string | undefined {
  if (entry.status === "failed") return "var(--danger)";
  if (entry.status === "skipped") return "var(--danger)";
  if (entry.status === "done") return undefined;
  return "var(--ink-soft)";
}

/**
 * Batch CSV import — report generation isn't retroactive (a report's
 * "season to date" numbers are computed once, from whatever's already in
 * the database, when that report is generated), so importing a season's
 * worth of CSVs out of order would leave earlier-generated reports
 * permanently missing data from sessions that got uploaded after them.
 * This sorts every selected file by the session date found inside it
 * (not filename or selection order) before uploading, and sends them one
 * at a time to the same /api/upload endpoint a single-file upload already
 * uses — no server changes, same proven per-file behavior, just the right
 * order. Stops at the first failure rather than skipping ahead, since a
 * later file succeeding while an earlier one failed would reintroduce the
 * exact ordering problem this exists to prevent.
 */
export default function BatchCsvUploadForm() {
  const router = useRouter();
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [stage, setStage] = useState<"select" | "ready" | "running" | "done">("select");
  const [busy, setBusy] = useState(false);

  async function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    const withDates: FileEntry[] = [];
    for (const file of Array.from(fileList)) {
      let date: string | null = null;
      try {
        date = peekCsvDate(await file.text());
      } catch {
        date = null;
      }
      withDates.push({ file, date, status: "pending" });
    }
    setEntries(sortEntries(withDates));
    setStage("ready");
    setBusy(false);
  }

  async function runBatch() {
    setStage("running");
    setBusy(true);
    const next = [...entries];

    for (let i = 0; i < next.length; i++) {
      if (next[i].date === null) {
        next[i] = { ...next[i], status: "skipped", error: "No Date column found — not uploaded." };
        setEntries([...next]);
        continue;
      }

      next[i] = { ...next[i], status: "uploading" };
      setEntries([...next]);

      try {
        const body = new FormData();
        body.set("file", next[i].file);
        const res = await fetch("/api/upload", { method: "POST", body });

        let data: unknown;
        try {
          data = await res.json();
        } catch {
          next[i] = { ...next[i], status: "failed", error: res.ok ? "Unreadable server response." : `HTTP ${res.status}` };
          setEntries([...next]);
          break;
        }

        if (!res.ok) {
          const message = data && typeof data === "object" && "error" in data ? String((data as { error: unknown }).error) : "Import failed";
          next[i] = { ...next[i], status: "failed", error: message };
          setEntries([...next]);
          break; // a later file's season-to-date math depends on every earlier one having gone in first
        }

        const result = data as CsvUploadResponse;
        next[i] = {
          ...next[i],
          status: "done",
          summary:
            `${result.rowCount} pitches` +
            (result.warnings ? `, ${result.warnings} skipped` : "") +
            (result.reportErrors ? `, ${result.reportErrors} report errors` : ""),
        };
        setEntries([...next]);
      } catch (err) {
        next[i] = { ...next[i], status: "failed", error: err instanceof Error ? err.message : "Upload failed — check your connection." };
        setEntries([...next]);
        break;
      }
    }

    setBusy(false);
    setStage("done");
    router.refresh();
  }

  function reset() {
    setEntries([]);
    setStage("select");
  }

  const remaining = entries.filter((e) => e.date !== null && e.status !== "done" && e.status !== "skipped" && e.status !== "failed").length;
  const failedIndex = entries.findIndex((e) => e.status === "failed");

  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)", padding: 16, maxWidth: 560 }}>
      <p style={{ fontWeight: 700, marginBottom: 6 }}>Batch Import Trackman CSVs</p>
      <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
        Select every CSV you need at once — they&apos;re sorted by the session date found inside each file (not
        filename or selection order) and uploaded one at a time in that order, since Post Game Report &quot;season to
        date&quot; numbers depend on earlier sessions already being in before a later one is imported.
      </p>

      {stage === "select" && (
        <input type="file" accept=".csv" multiple disabled={busy} onChange={(e) => handleFilesSelected(e.target.files)} />
      )}

      {stage !== "select" && (
        <>
          <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px 0", fontSize: 13 }}>
            {entries.map((entry, i) => (
              <li
                key={i}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "6px 0",
                  borderBottom: i === entries.length - 1 ? "none" : "1px solid var(--border-soft)",
                }}
              >
                <span style={{ fontWeight: 600 }}>{entry.file.name}</span>
                <span style={{ color: statusColor(entry), whiteSpace: "nowrap" }}>{statusLabel(entry)}</span>
              </li>
            ))}
          </ul>

          {stage === "ready" && (
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={runBatch}>
                Start Import ({entries.filter((e) => e.date !== null).length} file{entries.length === 1 ? "" : "s"})
              </button>
              <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={reset}>
                Choose different files
              </button>
            </div>
          )}

          {stage === "running" && (
            <p className="muted" style={{ fontSize: 13 }}>
              Importing — {remaining} remaining. Don&apos;t close this tab.
            </p>
          )}

          {stage === "done" && (
            <>
              {failedIndex !== -1 && (
                <p style={{ color: "var(--danger)", fontSize: 13, marginBottom: 8 }}>
                  Stopped after {entries[failedIndex].file.name} failed — the files after it were never attempted, so
                  nothing&apos;s out of order. Fix the issue and re-select the remaining files to continue.
                </p>
              )}
              <button type="button" className="btn btn-sm" onClick={reset}>
                Upload more
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
