import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { importTrackmanCsv } from "@/lib/importTrackman";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file" }, { status: 400 });
  }

  const csvText = await file.text();

  try {
    const result = await importTrackmanCsv({ filename: file.name, csvText, uploadedBy: "admin" });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
