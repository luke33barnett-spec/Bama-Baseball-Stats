import { Svg, Path, Circle } from "@react-pdf/renderer";
import { SprayPoint } from "@/lib/gameReports";
import { pitchTypeColor } from "@/lib/pdf/reportStyles";

const MAX_DISTANCE = 350; // feet — anything past this (a long HR) just clips to the fence

/** A simple outfield wedge (two 45-degree foul lines + an arced fence) with batted-ball landing spots plotted by bearing/distance — not a real park shape, just enough geometry to read spray direction at a glance. */
export function SprayChart({ width, height, points }: { width: number; height: number; points: SprayPoint[] }) {
  const baseX = width / 2;
  const baseY = height - 4;
  const radius = Math.min(width / 2 - 4, height - 10);

  const toXY = (bearing: number, distance: number) => {
    const clamped = Math.min(distance, MAX_DISTANCE);
    const rad = (bearing * Math.PI) / 180;
    const r = (clamped / MAX_DISTANCE) * radius;
    return { x: baseX + r * Math.sin(rad), y: baseY - r * Math.cos(rad) };
  };

  const foulLineL = toXY(-45, MAX_DISTANCE);
  const foulLineR = toXY(45, MAX_DISTANCE);
  const arcPoints: string[] = [];
  for (let b = -45; b <= 45; b += 5) {
    const { x, y } = toXY(b, MAX_DISTANCE);
    arcPoints.push(`${x},${y}`);
  }

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Path
        d={`M ${baseX} ${baseY} L ${foulLineL.x} ${foulLineL.y} L ${arcPoints.join(" L ")} L ${foulLineR.x} ${foulLineR.y} Z`}
        fill="#e8f3ea"
        stroke="#7a9b85"
        strokeWidth={0.75}
      />
      <Circle cx={baseX} cy={baseY} r={1.5} fill="#333" />
      {points.map((p, i) => {
        const { x, y } = toXY(p.bearing, p.distance);
        return <Circle key={i} cx={x} cy={y} r={2.2} fill={pitchTypeColor(p.pitchType)} stroke="#1a1a1a" strokeWidth={0.4} />;
      })}
    </Svg>
  );
}
