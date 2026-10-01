import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { syncHittersFromSheets } from "@/lib/sheetSync";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const totalsFile = formData.get("totalsFile");
  const qabFile = formData.get("qabFile");

  if (!(totalsFile instanceof File)) {
    return NextResponse.json({ error: "Missing the Totals sheet CSV" }, { status: 400 });
  }

  try {
    const totalsCsv = await totalsFile.text();
    const qabCsv = qabFile instanceof File ? await qabFile.text() : null;
    const result = await syncHittersFromSheets(totalsCsv, qabCsv);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("Sheet sync failed:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Sync failed" }, { status: 500 });
  }
}
