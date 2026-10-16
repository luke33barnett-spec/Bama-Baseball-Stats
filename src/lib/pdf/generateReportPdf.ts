import { renderToBuffer } from "@react-pdf/renderer";
import { HitterReportData, PitcherReportData } from "@/lib/gameReports";
import { HitterReportDocument } from "@/lib/pdf/HitterReportDocument";
import { PitcherReportDocument } from "@/lib/pdf/PitcherReportDocument";

// Returned as a plain Uint8Array<ArrayBuffer>, not the Buffer renderToBuffer
// gives back — Buffer's type is generic over ArrayBufferLike (which also
// covers SharedArrayBuffer, never actually the case for a freshly-rendered
// PDF), while Prisma's Bytes fields want a Uint8Array<ArrayBuffer>
// specifically; wrapping once here means neither callsite (the importer, or
// a future PDF-serving route) has to juggle the cast itself.
export async function generateHitterReportPdf(data: HitterReportData): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await renderToBuffer(HitterReportDocument({ data }))) as Uint8Array<ArrayBuffer>;
}

export async function generatePitcherReportPdf(data: PitcherReportData): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await renderToBuffer(PitcherReportDocument({ data }))) as Uint8Array<ArrayBuffer>;
}
