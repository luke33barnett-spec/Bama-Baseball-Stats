import { View, Text } from "@react-pdf/renderer";
import { CRIMSON, BORDER } from "@/lib/pdf/reportStyles";

export interface StatCell {
  label: string;
  value: string;
}

/** The "Game Stat Line" table at the top of a report — one header row of labels, one row of values, columns sized evenly. */
export function StatLineTable({ cells }: { cells: StatCell[] }) {
  return (
    <View style={{ borderWidth: 1, borderColor: BORDER, marginBottom: 10 }}>
      <View style={{ flexDirection: "row", backgroundColor: CRIMSON }}>
        {cells.map((c, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              borderRightWidth: i === cells.length - 1 ? 0 : 1,
              borderRightColor: "#ffffff33",
              paddingVertical: 4,
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 7, color: "#ffffff", fontWeight: 700, textAlign: "center" }}>{c.label}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row" }}>
        {cells.map((c, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              borderRightWidth: i === cells.length - 1 ? 0 : 1,
              borderRightColor: BORDER,
              paddingVertical: 5,
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 9, textAlign: "center" }}>{c.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
