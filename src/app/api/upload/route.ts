import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { importTrackmanCsv } from "@/lib/importTrackman";
import { importPitcherReportPdf } from "@/lib/importPitcherReportPdf";

// PDF table extraction (pdfjs parsing) can take a few seconds, especially on
// a cold serverless start — Vercel's default function timeout (10s on
// Hobby) can clip that. This raises the ceiling; still capped by plan.
export const maxDuration = 60;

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

  const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";

  try {
    if (isPdf) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const result = await importPitcherReportPdf({ filename: file.name, buffer, uploadedBy: "admin" });
      return NextResponse.json({ ok: true, type: "pdf", ...result });
    }

    const csvText = await file.text();
    const result = await importTrackmanCsv({ filename: file.name, csvText, uploadedBy: "admin" });
    return NextResponse.json({ ok: true, type: "csv", ...result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
