"use client";

import { useState, useTransition } from "react";
import { deleteAllImportBatches } from "@/app/admin/players/actions";

type Status = { kind: "idle" } | { kind: "error"; message: string } | { kind: "done"; deletedCount: number };

export default function DeleteAllUploadsButton() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [pending, startTransition] = useTransition();

  function close() {
    setOpen(false);
    setPassword("");
    setStatus({ kind: "idle" });
  }

  function submit() {
    startTransition(async () => {
      try {
        const result = await deleteAllImportBatches(password);
        setPassword("");
        setStatus({ kind: "done", deletedCount: result.deletedCount });
      } catch (err) {
        setStatus({ kind: "error", message: err instanceof Error ? err.message : "Delete failed" });
      }
    });
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="btn btn-danger btn-sm">
        Delete All Uploaded Data
      </button>
    );
  }

  if (status.kind === "done") {
    return (
      <div style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
        <span>
          Deleted {status.deletedCount} upload{status.deletedCount === 1 ? "" : "s"} and everything they created.
        </span>
        <button onClick={close} className="btn btn-sm">
          Close
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        border: "1px solid var(--danger)",
        borderRadius: 8,
        padding: 12,
        display: "grid",
        gap: 8,
        maxWidth: 480,
        background: "#fef2f2",
      }}
    >
      <strong style={{ color: "var(--danger)" }}>This permanently deletes every uploaded CSV/PDF&apos;s data</strong>
      <span style={{ fontSize: 13 }}>
        Every pitch, Fall Stat, exit-velo/bat-tracking row, and Post Game Report from every upload, for every player
        and date, is gone — leaderboards and profile pages go back to empty. Player accounts and logins are not
        affected. This cannot be undone.
      </span>
      <label className="field" style={{ marginTop: 4 }}>
        Password
        <input
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={pending}
          autoFocus
        />
      </label>
      {status.kind === "error" && <span style={{ fontSize: 13, color: "var(--danger)" }}>{status.message}</span>}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          disabled={pending || !password}
          onClick={submit}
          className="btn btn-sm"
          style={{ background: "var(--danger)", color: "white", border: "none" }}
        >
          {pending ? "Deleting..." : "Confirm — Delete Everything"}
        </button>
        <button onClick={close} disabled={pending} className="btn btn-sm">
          Cancel
        </button>
      </div>
    </div>
  );
}
