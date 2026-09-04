"use client";

import { useState } from "react";

/** A single collapsed-by-default outing row that expands to reveal its detail. */
export function CollapsibleGroup({
  label,
  children,
  defaultOpen = false,
}: {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div style={{ borderBottom: "1px solid var(--border-soft)" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          textAlign: "left",
          padding: "10px 4px",
          background: "none",
          border: "none",
          cursor: "pointer",
          font: "inherit",
          fontSize: 13,
        }}
      >
        <span
          style={{
            display: "inline-block",
            width: 10,
            transform: open ? "rotate(90deg)" : "none",
            transition: "transform 0.15s",
            color: "var(--crimson)",
          }}
        >
          &#9656;
        </span>
        <strong>{label}</strong>
      </button>
      {open && <div style={{ padding: "0 4px 14px 22px" }}>{children}</div>}
    </div>
  );
}
