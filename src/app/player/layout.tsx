import { requirePlayer } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import Crest from "@/components/Crest";

export default async function PlayerLayout({ children }: { children: React.ReactNode }) {
  await requirePlayer();

  return (
    <>
      <header className="app-header">
        <div className="brand">
          <Crest size={26} />
          <span className="brand-name">Bama Baseball</span>
        </div>
        <LogoutButton />
      </header>
      <main className="main">{children}</main>
    </>
  );
}
