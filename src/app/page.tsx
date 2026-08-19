import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function Home() {
  const session = await getSession();
  if (session?.role === "admin") redirect("/admin/players");
  if (session?.role === "player") redirect("/player");
  redirect("/login");
}
