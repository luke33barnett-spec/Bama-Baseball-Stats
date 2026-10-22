import { PDFDocument } from "pdf-lib";

/**
 * Combines already-generated report PDFs (each a GameReport's stored
 * `pdf` bytes — one or two pages, produced by react-pdf at import time)
 * into a single PDF, in the order given. react-pdf itself can't do this:
 * it only renders a fresh PDF from React components, not splice together
 * bytes that already exist. Used for the bulk "export everyone's report
 * for this date" download so a coach can print the whole stack at once.
 */
export async function mergeReportPdfs(buffers: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();

  for (const buffer of buffers) {
    const doc = await PDFDocument.load(buffer);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    for (const page of pages) merged.addPage(page);
  }

  return merged.save();
}
