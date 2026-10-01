import { NextRequest, NextResponse } from "next/server";
import { syncHittersFromSheets } from "@/lib/sheetSync";

// Several sequential hitter upserts (delete + recreate each) can add up —
// matches the headroom given to the other admin import routes.
export const maxDuration = 60;

/**
 * Called by the Google Apps Script installable trigger on the hitter stats
 * sheet, every time it's edited. Auth is a shared secret (SHEET_SYNC_SECRET)
 * in the Authorization header, the same bearer-token pattern as the Trackman
 * cron sync — the script sends it, nothing else should know it.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.SHEET_SYNC_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { totalsCsv?: string; qabCsv?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.totalsCsv) {
    return NextResponse.json({ error: "totalsCsv is required" }, { status: 400 });
  }

  try {
    const result = await syncHittersFromSheets(body.totalsCsv, body.qabCsv ?? null);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("Sheet sync webhook failed:", err);
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
