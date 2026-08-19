import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <div style={{ fontFamily: "system-ui, sans-serif" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "12px 24px",
          borderBottom: "1px solid #ddd",
        }}
      >
        <nav style={{ display: "flex", gap: 16 }}>
          <Link href="/admin/players">Players</Link>
        </nav>
        <LogoutButton />
      </header>
      <main style={{ padding: 24, maxWidth: 960, margin: "0 auto" }}>{children}</main>
    </div>
  );
}
