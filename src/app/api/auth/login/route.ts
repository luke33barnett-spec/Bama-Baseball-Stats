import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionToken } from "@/lib/session";
import { SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { type, identifier, password } = body as {
    type?: string;
    identifier?: string;
    password?: string;
  };

  if (!password) {
    return NextResponse.json({ error: "Password is required" }, { status: 400 });
  }

  let token: string;

  if (type === "admin") {
    if (password !== process.env.ADMIN_PASSWORD) {
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
    }
    token = createSessionToken({ role: "admin" });
  } else if (type === "player") {
    if (!identifier) {
      return NextResponse.json({ error: "Player identifier is required" }, { status: 400 });
    }
    const player = await prisma.player.findUnique({
      where: { loginIdentifier: identifier.toLowerCase().trim() },
    });
    if (!player || !player.active) {
      return NextResponse.json({ error: "Player not found" }, { status: 401 });
    }
    const valid = await bcrypt.compare(password, player.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
    }
    token = createSessionToken({ role: "player", playerId: player.id });
  } else {
    return NextResponse.json({ error: "Invalid login type" }, { status: 400 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
