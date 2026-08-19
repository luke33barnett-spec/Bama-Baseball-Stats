import { PitchEvent } from "@/generated/prisma/client";

const WIDTH = 240;
const HEIGHT = 300;
const PAD = 20;

// Same fixed zone used for chase/zone rate calculations in src/lib/trackman.ts
const ZONE_SIDE = 0.83;
const ZONE_BOTTOM = 1.5;
const ZONE_TOP = 3.5;

const X_DOMAIN: [number, number] = [-2.5, 2.5];
const Z_DOMAIN: [number, number] = [0, 5];

function toX(plateX: number): number {
  const t = (plateX - X_DOMAIN[0]) / (X_DOMAIN[1] - X_DOMAIN[0]);
  return PAD + t * (WIDTH - 2 * PAD);
}

function toY(plateZ: number): number {
  const t = (plateZ - Z_DOMAIN[0]) / (Z_DOMAIN[1] - Z_DOMAIN[0]);
  return HEIGHT - PAD - t * (HEIGHT - 2 * PAD);
}

function dotColor(event: PitchEvent): string {
  if (!event.isSwing) return "#9ca3af"; // take
  if (event.isMiss) return "#dc2626"; // whiff
  if (event.isBarrel) return "#7c3aed"; // barrel contact
  return "#16a34a"; // contact
}

export default function HeatMap({ pitches }: { pitches: PitchEvent[] }) {
  const zoneX0 = toX(-ZONE_SIDE);
  const zoneX1 = toX(ZONE_SIDE);
  const zoneY0 = toY(ZONE_TOP);
  const zoneY1 = toY(ZONE_BOTTOM);

  return (
    <div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width={WIDTH}
        height={HEIGHT}
        style={{ background: "#fafafa", border: "1px solid #ddd", borderRadius: 4 }}
      >
        <rect
          x={zoneX0}
          y={zoneY0}
          width={zoneX1 - zoneX0}
          height={zoneY1 - zoneY0}
          fill="none"
          stroke="#333"
          strokeWidth={1.5}
        />
        {pitches.map((p) => (
          <circle key={p.id} cx={toX(p.plateX)} cy={toY(p.plateZ)} r={3.5} fill={dotColor(p)} fillOpacity={0.75} />
        ))}
      </svg>
      <div style={{ display: "flex", gap: 12, fontSize: 12, marginTop: 6, flexWrap: "wrap" }}>
        <Legend color="#9ca3af" label="Take" />
        <Legend color="#16a34a" label="Contact" />
        <Legend color="#7c3aed" label="Barrel" />
        <Legend color="#dc2626" label="Whiff" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" }} />
      {label}
    </span>
  );
}
