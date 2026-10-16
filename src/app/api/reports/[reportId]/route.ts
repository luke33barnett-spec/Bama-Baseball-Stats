import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest, { params }: { params: Promise<{ reportId: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { reportId } = await params;
  const report = await prisma.gameReport.findUnique({
    where: { id: reportId },
    select: { pdf: true, playerId: true, role: true, sessionDate: true, player: { select: { firstName: true, lastName: true } } },
  });

  if (!report) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Admins can view any report; a player can only view their own.
  if (session.role === "player" && report.playerId !== session.playerId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const date = report.sessionDate.toISOString().slice(0, 10);
  const name = `${report.player.firstName}-${report.player.lastName}-${date}-${report.role}`.replace(/[^a-zA-Z0-9-]/g, "");

  return new NextResponse(new Uint8Array(report.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${name}.pdf"`,
    },
  });
}
