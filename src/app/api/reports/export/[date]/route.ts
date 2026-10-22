import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mergeReportPdfs } from "@/lib/pdf/mergeReports";

// Merging a few dozen already-rendered PDFs is light work, but a big roster
// on a slow connection could still run past Vercel's default — same reason
// the single-file upload route raises this.
export const maxDuration = 60;

export async function GET(req: NextRequest, { params }: { params: Promise<{ date: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { date } = await params;
  const sessionDate = new Date(date);
  if (Number.isNaN(sessionDate.getTime())) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  const roleParam = req.nextUrl.searchParams.get("role");
  const roleFilter = roleParam === "hitting" || roleParam === "pitching" ? roleParam : null;

  const reports = await prisma.gameReport.findMany({
    where: roleFilter ? { sessionDate, role: roleFilter } : { sessionDate },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      role: true,
      playerId: true,
      pdf: true,
      createdAt: true,
      player: { select: { firstName: true, lastName: true } },
    },
  });

  if (reports.length === 0) {
    const label = roleFilter ? `${roleFilter} ` : "";
    return NextResponse.json({ error: `No ${label}reports found for this date` }, { status: 404 });
  }

  // A player can have more than one report for the same date+role if a CSV
  // for that session got re-uploaded (e.g. a fixed/corrected file) — each
  // re-upload is its own ImportBatch, so its own GameReport row. Ordered by
  // createdAt desc above, so the first one seen per player+role is the
  // newest; later duplicates for the same player+role are dropped rather
  // than printed twice.
  const seen = new Set<string>();
  const latestPerPlayerRole = reports.filter((r) => {
    const key = `${r.playerId}-${r.role}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Hitting reports first, then pitching — a coach handing off the stack to
  // the hitting or pitching staff can just split it in two — alphabetical
  // by last name within each group.
  latestPerPlayerRole.sort((a, b) => {
    if (a.role !== b.role) return a.role === "hitting" ? -1 : 1;
    return a.player.lastName.localeCompare(b.player.lastName) || a.player.firstName.localeCompare(b.player.firstName);
  });

  const merged = await mergeReportPdfs(latestPerPlayerRole.map((r) => new Uint8Array(r.pdf)));

  const dateLabel = sessionDate.toISOString().slice(0, 10);
  const roleLabel = roleFilter === "hitting" ? "-Hitters" : roleFilter === "pitching" ? "-Pitchers" : "";
  return new NextResponse(new Uint8Array(merged), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Reports-${dateLabel}${roleLabel}.pdf"`,
    },
  });
}
