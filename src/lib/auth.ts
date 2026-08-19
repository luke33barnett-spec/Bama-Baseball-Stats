import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SessionPayload, verifySessionToken } from "@/lib/session";

export const SESSION_COOKIE = "bama_session";

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}

export async function requireAdmin(): Promise<void> {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }
}

export async function requirePlayer() {
  const session = await getSession();
  if (!session || session.role !== "player") {
    redirect("/login");
  }
  const player = await prisma.player.findUnique({ where: { id: session.playerId } });
  if (!player) {
    redirect("/login");
  }
  return player;
}
