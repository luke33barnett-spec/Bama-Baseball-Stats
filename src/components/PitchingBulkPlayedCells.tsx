"use client";

import { useRef } from "react";

/**
 * Played checkbox + jersey/name + appearances, as one linked unit: appearances defaults
 * to 0 (not 1) and jumps to 1 the moment the row is checked, rather than every row on the
 * bulk sheet starting at 1 appearance regardless of who actually pitched. The coach can still
 * hand-edit appearances afterward (e.g. a reliever who came back for a second outing that day).
 */
export function PitchingBulkPlayedCells({
  playerId,
  jerseyNumber,
  name,
}: {
  playerId: string;
  jerseyNumber: number | null;
  name: string;
}) {
  const appearancesRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <td>
        <input
          type="checkbox"
          name={`played_${playerId}`}
          onChange={(e) => {
            if (appearancesRef.current) {
              appearancesRef.current.value = e.target.checked ? "1" : "0";
            }
          }}
        />
      </td>
      <td>{jerseyNumber ?? "-"}</td>
      <td style={{ whiteSpace: "nowrap" }}>{name}</td>
      <td>
        <input
          ref={appearancesRef}
          className="input"
          name={`appearances_${playerId}`}
          type="number"
          defaultValue={0}
          min={0}
          style={{ width: 44, padding: "4px 6px" }}
        />
      </td>
    </>
  );
}
