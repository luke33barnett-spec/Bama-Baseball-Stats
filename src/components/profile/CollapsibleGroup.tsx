"use client";

import { useState } from "react";

/** A single collapsed-by-default outing row that expands to reveal its detail. */
export function CollapsibleGroup({
  label,
  children,
  defaultOpen = false,
  actions,
  open: controlledOpen,
  onToggle,
}: {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  /** Optional controls (e.g. Edit/Delete) rendered beside the label, outside the collapse toggle. */
  actions?: React.ReactNode;
  /** Pass both to control open/closed from the parent (e.g. to force it open when editing); omit for the default uncontrolled behavior. */
  open?: boolean;
  onToggle?: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  const toggle = onToggle ?? (() => setInternalOpen((o) => !o));

  return (
    <div style={{ borderBottom: "1px solid var(--border-soft)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          onClick={toggle}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flex: 1,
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
        {actions && <span style={{ display: "flex", gap: 6, paddingRight: 4 }}>{actions}</span>}
      </div>
      {open && <div style={{ padding: "0 4px 14px 22px" }}>{children}</div>}
    </div>
  );
}
