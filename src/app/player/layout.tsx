import { requirePlayer } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";

export default async function PlayerLayout({ children }: { children: React.ReactNode }) {
  await requirePlayer();

  return (
    <div style={{ fontFamily: "system-ui, sans-serif" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "flex-end",
          padding: "12px 24px",
          borderBottom: "1px solid #ddd",
        }}
      >
        <LogoutButton />
      </header>
      <main style={{ padding: 24, maxWidth: 960, margin: "0 auto" }}>{children}</main>
    </div>
  );
}
