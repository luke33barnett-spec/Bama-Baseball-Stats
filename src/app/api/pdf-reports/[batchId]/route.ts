import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest, { params }: { params: Promise<{ batchId: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { batchId } = await params;
  const batch = await prisma.importBatch.findUnique({
    where: { id: batchId },
    select: { sourceFile: true, sourceFilename: true, pitchingGameEntries: { select: { playerId: true }, take: 1 } },
  });

  if (!batch || !batch.sourceFile) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Admins can view any report; a player can only view their own.
  if (session.role === "player" && batch.pitchingGameEntries[0]?.playerId !== session.playerId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return new NextResponse(new Uint8Array(batch.sourceFile), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${batch.sourceFilename.replace(/"/g, "")}"`,
    },
  });
}
