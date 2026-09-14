import { NextRequest, NextResponse } from "next/server";
import { syncTrackmanFtp } from "@/lib/ftpImport";

// FTPS listing + several CSV downloads/imports can run long, especially on
// a cold serverless start — Vercel's default function timeout (10s on
// Hobby) can clip that. This raises the ceiling; still capped by plan.
export const maxDuration = 300;

/**
 * Triggered by Vercel Cron (see vercel.json) — Vercel signs cron requests
 * with this bearer token automatically when CRON_SECRET is set, so this
 * rejects anyone else hitting the URL directly.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await syncTrackmanFtp();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
