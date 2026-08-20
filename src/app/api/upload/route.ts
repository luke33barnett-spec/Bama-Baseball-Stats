import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { importTrackmanCsv } from "@/lib/importTrackman";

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
      // Loaded on demand, not at module scope: pdf-parse pulls in pdfjs-dist,
      // which is heavy and worker-file-sensitive. If it ever fails to load
      // in a given deployment, a dynamic import here fails *this request*
      // inside the try/catch below — a top-level import would instead crash
      // the whole route module, taking every request (including plain CSV
      // uploads, which never need this library) down with it.
      //
      // The polyfill install has to happen *before* pdf-parse's own import
      // resolves, since pdfjs-dist references DOMMatrix at module load time
      // in some serverless runtimes.
      const { installDOMMatrixPolyfill } = await import("@/lib/domMatrixPolyfill");
      installDOMMatrixPolyfill();
      const { importPitcherReportPdf } = await import("@/lib/importPitcherReportPdf");
      const buffer = Buffer.from(await file.arrayBuffer());
      const opponentLabel = String(formData.get("opponentLabel") ?? "").trim() || undefined;
      const gameDateRaw = String(formData.get("gameDate") ?? "").trim();
      const gameDate = gameDateRaw ? new Date(gameDateRaw) : undefined;
      const result = await importPitcherReportPdf({ filename: file.name, buffer, uploadedBy: "admin", opponentLabel, gameDate });
      return NextResponse.json({ ok: true, type: "pdf", ...result });
    }

    const csvText = await file.text();
    const result = await importTrackmanCsv({ filename: file.name, csvText, uploadedBy: "admin" });
    return NextResponse.json({ ok: true, type: "csv", ...result });
  } catch (err) {
    console.error("Upload import failed:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Import failed" }, { status: 500 });
  }
}
