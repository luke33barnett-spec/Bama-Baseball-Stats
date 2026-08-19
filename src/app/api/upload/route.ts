import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ImportDataType } from "@/generated/prisma/client";
import { importCsvForPlayer } from "@/lib/importCsv";

const VALID_TYPES: ImportDataType[] = ["pitch_rates", "exit_data", "bat_tracking", "pitch_events"];

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const playerId = String(formData.get("playerId") ?? "");
  const dataType = String(formData.get("dataType") ?? "") as ImportDataType;
  const file = formData.get("file");

  if (!playerId || !VALID_TYPES.includes(dataType) || !(file instanceof File)) {
    return NextResponse.json({ error: "Missing playerId, dataType, or file" }, { status: 400 });
  }

  const csvText = await file.text();

  try {
    const result = await importCsvForPlayer({
      playerId,
      dataType,
      filename: file.name,
      csvText,
      uploadedBy: "admin",
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
