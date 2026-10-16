import { View, Text } from "@react-pdf/renderer";
import { CRIMSON } from "@/lib/pdf/reportStyles";

function fmtDate(d: Date): string {
  const mm = d.getUTCMonth() + 1;
  const dd = d.getUTCDate();
  const yy = String(d.getUTCFullYear()).slice(-2);
  return `${String(mm).padStart(2, "0")}/${String(dd).padStart(2, "0")}/${yy}`;
}

export function ReportHeader({ playerName, title, sessionDate }: { playerName: string; title: string; sessionDate: Date }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 10 }}>
      <View>
        <Text style={{ fontSize: 9, color: CRIMSON, fontWeight: 700, letterSpacing: 1 }}>ALABAMA BASEBALL</Text>
        <Text style={{ fontSize: 16, fontWeight: 700, marginTop: 2 }}>
          {playerName} – {title}
        </Text>
      </View>
      <Text style={{ fontSize: 9 }}>Date: {fmtDate(sessionDate)}</Text>
    </View>
  );
}
