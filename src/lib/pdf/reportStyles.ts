/** Shared colors/constants for the Post Game Report PDFs — kept separate from the Document components so ZoneBox and both reports agree on the same legend. */

export const CRIMSON = "#9e1b32";
export const CRIMSON_TINT = "#fbeced";
export const BORDER = "#cfc7c4";
export const TEXT = "#1a1a1a";
export const MUTED = "#555555";

export const PITCH_TYPE_COLOR: Record<string, string> = {
  Fastball: "#d62828",
  Sinker: "#e76f24",
  Cutter: "#6f4518",
  Slider: "#d4a017",
  Sweeper: "#9b59b6",
  Curveball: "#2a6fd6",
  Slurve: "#5b7fd6",
  Screwball: "#17a398",
  Changeup: "#2a9d4a",
  Splitter: "#16a085",
  Forkball: "#0f766e",
  Knuckleball: "#8d6e63",
  "Knuckle Curve": "#3f51b5",
  Other: "#777777",
};

export function pitchTypeColor(pitchType: string | null): string {
  return (pitchType && PITCH_TYPE_COLOR[pitchType]) || "#777777";
}

export type PitchCallShape = "diamond" | "triangle" | "circle" | "square" | "invertedTriangle";

const CALL_SHAPE: Record<string, PitchCallShape> = {
  FoulBall: "diamond",
  FoulBallFieldable: "diamond",
  FoulBallNotFieldable: "diamond",
  StrikeCalled: "triangle",
  BallCalled: "circle",
  StrikeSwinging: "square",
  InPlay: "invertedTriangle",
};

export function pitchCallShape(pitchCall: string): PitchCallShape {
  return CALL_SHAPE[pitchCall] ?? "circle";
}

export const PITCH_CALL_LEGEND: { shape: PitchCallShape; label: string }[] = [
  { shape: "diamond", label: "Foul" },
  { shape: "triangle", label: "Strike Call" },
  { shape: "circle", label: "Ball" },
  { shape: "square", label: "Whiff" },
  { shape: "invertedTriangle", label: "BIP" },
];
