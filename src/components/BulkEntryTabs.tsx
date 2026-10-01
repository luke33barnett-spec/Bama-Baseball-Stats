import Link from "next/link";

export function BulkEntryTabs({ active }: { active: "hitting" | "pitching" }) {
  const tabs = [
    { key: "hitting", label: "Hitter Sheet Sync", href: "/admin/players/bulk-entry" },
    { key: "pitching", label: "Pitching", href: "/admin/players/bulk-entry/pitching" },
  ] as const;

  return (
    <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className="btn btn-sm"
          style={
            active === t.key
              ? { background: "var(--crimson)", color: "white", border: "none" }
              : { background: "white" }
          }
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
