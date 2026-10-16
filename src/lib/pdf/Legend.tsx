import { View, Text, Svg, Circle, Rect, Polygon } from "@react-pdf/renderer";
import { PITCH_CALL_LEGEND, PITCH_TYPE_COLOR, PitchCallShape } from "@/lib/pdf/reportStyles";

function CallShapeIcon({ shape, color = "#444" }: { shape: PitchCallShape; color?: string }) {
  const r = 3.2;
  const c = 5;
  return (
    <Svg width={10} height={10} viewBox="0 0 10 10">
      {shape === "circle" && <Circle cx={c} cy={c} r={r} fill={color} />}
      {shape === "square" && <Rect x={c - r} y={c - r} width={r * 2} height={r * 2} fill={color} />}
      {shape === "diamond" && <Polygon points={`${c},${c - r} ${c + r},${c} ${c},${c + r} ${c - r},${c}`} fill={color} />}
      {shape === "triangle" && <Polygon points={`${c},${c - r} ${c + r},${c + r - 0.5} ${c - r},${c + r - 0.5}`} fill={color} />}
      {shape === "invertedTriangle" && <Polygon points={`${c - r},${c - r + 0.5} ${c + r},${c - r + 0.5} ${c},${c + r}`} fill={color} />}
    </Svg>
  );
}

/** The shared Pitch Type / Pitch Call legend row, restricted to the pitch types actually seen in this report (no point showing a Sinker swatch for a pitcher who never threw one). */
export function Legend({ pitchTypes }: { pitchTypes: string[] }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8, marginBottom: 4 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Text style={{ fontSize: 7, fontWeight: 700, marginRight: 2 }}>Pitch Type:</Text>
        {pitchTypes.map((t) => (
          <View key={t} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <Svg width={8} height={8} viewBox="0 0 8 8">
              <Circle cx={4} cy={4} r={3.2} fill={PITCH_TYPE_COLOR[t] ?? "#777777"} />
            </Svg>
            <Text style={{ fontSize: 7 }}>{t}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Text style={{ fontSize: 7, fontWeight: 700, marginRight: 2 }}>Pitch Call:</Text>
        {PITCH_CALL_LEGEND.map((c) => (
          <View key={c.label} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <CallShapeIcon shape={c.shape} />
            <Text style={{ fontSize: 7 }}>{c.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
