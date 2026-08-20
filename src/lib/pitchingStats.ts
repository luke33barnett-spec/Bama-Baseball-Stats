export interface PitchingRates {
  era: number | null;
  whip: number | null;
}

function round(n: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

/** outs = whole innings * 3 + partial (0/1/2), the box-score "6.1 IP" convention. */
export function outsToInnings(outs: number): number {
  return Math.floor(outs / 3) + (outs % 3) / 10;
}

export function inningsToOuts(whole: number, partial: number): number {
  return whole * 3 + partial;
}

export function computePitchingRates(outs: number, earnedRuns: number, walks: number, hits: number): PitchingRates {
  if (outs <= 0) return { era: null, whip: null };
  const inningsPitched = outs / 3;
  return {
    era: round((earnedRuns * 9) / inningsPitched),
    whip: round((walks + hits) / inningsPitched),
  };
}
