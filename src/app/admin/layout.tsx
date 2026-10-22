import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import Crest from "@/components/Crest";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <>
      <header className="app-header">
        <div className="brand">
          <Crest size={26} />
          <span className="brand-name">Bama Baseball</span>
        </div>
        <div className="nav">
          <Link href="/admin/players" className="nav-link">
            Players
          </Link>
          <Link href="/admin/leaderboards" className="nav-link">
            Leaderboards
          </Link>
          <Link href="/admin/reports" className="nav-link">
            Reports
          </Link>
          <LogoutButton />
        </div>
      </header>
      <main className="main">{children}</main>
    </>
  );
}
