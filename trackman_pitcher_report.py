#!/usr/bin/env python3
"""
trackman_pitcher_report.py
==========================

Advanced pitch-execution ("Command & Intent") report for any pitcher in any
TrackMan v3 pitch-by-pitch CSV export.

The script answers three questions a pitching coach actually asks:

  1. WHERE did the pitches go?      -> Statcast attack zones (Heart/Shadow/Chase/Waste)
  2. HOW REPEATABLE was the shape?  -> cluster spread in inches off each pitch-type centroid
  3. DID INTENT MATCH THE COUNT?    -> ahead vs behind/even execution, plus Nitro-zone misses

Usage
-----
    python3 trackman_pitcher_report.py                      # scan ./ for CSVs, prompt
    python3 trackman_pitcher_report.py game.csv             # prompt for pitcher
    python3 trackman_pitcher_report.py game.csv --pitcher "Smith"
    python3 trackman_pitcher_report.py game.csv --team ALA_CRI     # every pitcher on a team
    python3 trackman_pitcher_report.py game.csv --all --no-interactive

Dependencies: none. Standard library only (Python 3.8+), so it runs on a
coach's laptop without a virtualenv.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import math
import os
import re
import statistics
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

# ---------------------------------------------------------------------------
# Geometry constants (all lengths in feet unless the name says inches)
# ---------------------------------------------------------------------------

# A baseball is 2.9" across. Every attack-zone ring is measured in ball widths
# off the strike-zone edge, so this is the unit the whole model is built on.
BALL_WIDTH_FT = 2.9 / 12.0

# Nominal rule-book-ish zone. Overridden per pitcher when the export carries
# per-batter zone columns (see --fixed-zone).
DEFAULT_ZONE_HALF_WIDTH = 0.71
DEFAULT_ZONE_BOTTOM = 1.5
DEFAULT_ZONE_TOP = 3.5

# Heart = middle 67% of the zone in both width and height.
HEART_FRACTION = 0.67

# Shadow reaches from the heart edge out past the zone edge by this many ball
# widths; Chase adds one more ball width beyond that; everything else is Waste.
DEFAULT_SHADOW_BALLS = 1.5
DEFAULT_CHASE_BALLS = 1.0

# "Nitro" = the middle-middle sweet spot hitters do damage in.
NITRO_HALF_WIDTH = 0.5
NITRO_BOTTOM = 1.8
NITRO_TOP = 2.7

# Count leverage buckets. Anything not listed (0-0, 2-2, 3-2) is reported
# separately rather than silently folded into one of these.
AHEAD_COUNTS = {(0, 1), (0, 2), (1, 2)}
BEHIND_EVEN_COUNTS = {(1, 0), (2, 0), (3, 0), (3, 1), (1, 1), (2, 1)}

ZONE_NAMES = ("Heart", "Shadow", "Chase", "Waste")

# Below this many pitches on either side of a comparison, the report states the
# numbers but withholds the coaching verdict.
MIN_PITCHES_FOR_VERDICT = 10

# ---------------------------------------------------------------------------
# CSV column resolution
# ---------------------------------------------------------------------------

# TrackMan exports drift in casing/spacing between versions and vendors, and
# some derived exports use Statcast-ish names, so every column is resolved
# through an alias list against a punctuation-stripped lowercase header.
COLUMN_ALIASES: Dict[str, Sequence[str]] = {
    "pitcher": ("pitcher", "pitchername"),
    "pitcherid": ("pitcherid",),
    "pitcherteam": ("pitcherteam",),
    "pitcherthrows": ("pitcherthrows", "pitcherhand", "throws", "phand"),
    "batter": ("batter", "battername"),
    "batterside": ("batterside", "batterhand", "stand", "bhand"),
    "taggedpitchtype": ("taggedpitchtype", "pitchtype"),
    "autopitchtype": ("autopitchtype", "autotaggedpitchtype"),
    "platelocside": ("platelocside", "platex", "px", "platelocx"),
    "platelocheight": ("platelocheight", "platez", "pz", "platelocz"),
    "balls": ("balls", "ballsbeforepitch", "prebballs"),
    "strikes": ("strikes", "strikesbeforepitch", "prebstrikes"),
    "date": ("date", "gamedate", "localdate", "utcdate"),
    "pitchcall": ("pitchcall",),
    "relspeed": ("relspeed", "releasespeed", "pitchvelo", "velocity"),
    "szbottom": ("strikezonebottom", "szbot", "bottomofzone", "zonebottom"),
    "sztop": ("strikezonetop", "sztop", "topofzone", "zonetop"),
}

# Same canonical pitch-type spellings the web app uses (src/lib/trackman.ts),
# so a report and the site never disagree about what a "Changeup" is called.
PITCH_TYPE_CANONICAL = {
    "fastball": "Fastball",
    "fourseamfastball": "Fastball",
    "sinker": "Sinker",
    "twoseamfastball": "Sinker",
    "cutter": "Cutter",
    "slider": "Slider",
    "sweeper": "Sweeper",
    "curveball": "Curveball",
    "curve": "Curveball",
    "slurve": "Slurve",
    "screwball": "Screwball",
    "changeup": "Changeup",
    "splitter": "Splitter",
    "forkball": "Forkball",
    "knuckleball": "Knuckleball",
    "knucklecurve": "Knuckle Curve",
    "other": "Other",
}

NULLISH = {"", "na", "n/a", "null", "none", "undefined", "-", "nan"}


def norm_key(value: str) -> str:
    """Lowercase and strip everything that isn't a letter or digit."""
    return re.sub(r"[^a-z0-9]", "", value.lower())


def resolve_columns(fieldnames: Sequence[str]) -> Dict[str, str]:
    """Map canonical column name -> the actual header string in this file."""
    by_norm = {}
    for name in fieldnames or ():
        if name is None:
            continue
        by_norm.setdefault(norm_key(name), name)

    resolved: Dict[str, str] = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for alias in aliases:
            if alias in by_norm:
                resolved[canonical] = by_norm[alias]
                break
    return resolved


def cell(row: dict, columns: Dict[str, str], key: str) -> str:
    header = columns.get(key)
    if header is None:
        return ""
    return (row.get(header) or "").strip()


def to_float(raw: str) -> Optional[float]:
    if raw is None:
        return None
    text = raw.strip()
    if text.lower() in NULLISH:
        return None
    try:
        value = float(text)
    except ValueError:
        return None
    return value if math.isfinite(value) else None


def to_int(raw: str) -> Optional[int]:
    value = to_float(raw)
    return None if value is None else int(round(value))


def normalize_pitch_type(tagged: str, auto: str) -> str:
    """Prefer the coach's manual tag; fall back to the auto-classifier."""
    for candidate in (tagged, auto):
        text = (candidate or "").strip()
        if not text or text.lower() in NULLISH:
            continue
        return PITCH_TYPE_CANONICAL.get(norm_key(text), text)
    return "Unclassified"


def normalize_side(raw: str) -> str:
    """BatterSide/PitcherThrows -> 'R' / 'L' / '?' (handles Right/left/R/S)."""
    text = (raw or "").strip().lower()
    if not text or text in NULLISH:
        return "?"
    if text.startswith("r"):
        return "R"
    if text.startswith("l"):
        return "L"
    if text.startswith("s") or text.startswith("b"):  # switch / both
        return "S"
    return "?"


def normalize_date(raw: str) -> str:
    """
    TrackMan writes dates as M/D/YYYY, but other exports use ISO or bolt a
    timestamp on. Fold everything to YYYY-MM-DD so dates sort correctly and are
    safe to drop into an output filename; unparseable values pass through
    slugified rather than being lost.
    """
    text = (raw or "").strip()
    if not text or text.lower() in NULLISH:
        return ""
    # Drop any time component ("5/21/2026 6:30:00 PM", "2026-05-21T18:30:00Z").
    head = re.split(r"[T ]", text, 1)[0]
    for fmt in ("%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y", "%Y/%m/%d", "%m-%d-%Y", "%m/%d/%y"):
        try:
            return dt.datetime.strptime(head, fmt).date().isoformat()
        except ValueError:
            continue
    return slugify(head)


def display_name(raw: str) -> str:
    """TrackMan writes 'Last, First'. Render it as 'First Last'."""
    name = (raw or "").strip()
    if "," in name:
        last, _, first = name.partition(",")
        name = f"{first.strip()} {last.strip()}".strip()
    return re.sub(r"\s+", " ", name)


def slugify(text: str) -> str:
    return re.sub(r"[^A-Za-z0-9]+", "_", text).strip("_") or "Unknown"


# ---------------------------------------------------------------------------
# Data model
# ---------------------------------------------------------------------------


@dataclass
class Pitch:
    pitcher: str          # display name, "First Last"
    pitcher_key: str      # PitcherId when present, else the raw name
    team: str
    throws: str           # 'R' / 'L' / '?'
    pitch_type: str
    side: float           # PlateLocSide, feet (catcher's view, + = to the right)
    height: float         # PlateLocHeight, feet
    batter_side: str      # 'R' / 'L' / 'S' / '?'
    balls: int
    strikes: int
    date: str
    velo: Optional[float]
    sz_bottom: Optional[float]
    sz_top: Optional[float]
    pitch_call: str

    @property
    def count(self) -> Tuple[int, int]:
        return (self.balls, self.strikes)

    @property
    def count_label(self) -> str:
        return f"{self.balls}-{self.strikes}"

    @property
    def leverage(self) -> str:
        if self.count in AHEAD_COUNTS:
            return "Ahead"
        if self.count in BEHIND_EVEN_COUNTS:
            return "Behind/Even"
        return "Other"


@dataclass
class LoadReport:
    pitches: List[Pitch]
    total_rows: int
    dropped_no_location: int
    dropped_no_pitcher: int
    auto_type_fallbacks: int
    missing_count_data: int
    missing_columns: List[str]


REQUIRED_COLUMNS = ("pitcher", "platelocside", "platelocheight")


def load_pitches(path: str) -> LoadReport:
    """Read a TrackMan CSV and normalize it into clean Pitch records."""
    with open(path, "r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        columns = resolve_columns(reader.fieldnames or [])
        missing = [name for name in REQUIRED_COLUMNS if name not in columns]
        if missing:
            raise SystemExit(
                f"ERROR: {os.path.basename(path)} is missing required column(s): "
                f"{', '.join(missing)}.\nHeaders found: {', '.join(reader.fieldnames or []) or '(none)'}"
            )

        pitches: List[Pitch] = []
        total = 0
        dropped_location = 0
        dropped_pitcher = 0
        auto_fallbacks = 0
        missing_counts = 0

        for row in reader:
            total += 1

            name = display_name(cell(row, columns, "pitcher"))
            if not name:
                dropped_pitcher += 1
                continue

            side = to_float(cell(row, columns, "platelocside"))
            height = to_float(cell(row, columns, "platelocheight"))
            if side is None or height is None:
                dropped_location += 1
                continue

            tagged = cell(row, columns, "taggedpitchtype")
            auto = cell(row, columns, "autopitchtype")
            if (not tagged or tagged.lower() in NULLISH) and auto and auto.lower() not in NULLISH:
                auto_fallbacks += 1

            balls = to_int(cell(row, columns, "balls"))
            strikes = to_int(cell(row, columns, "strikes"))
            if balls is None or strikes is None:
                missing_counts += 1
            # Clamp to legal baseball counts; TrackMan occasionally exports the
            # post-pitch count, which can read 4 balls / 3 strikes.
            balls = min(max(balls if balls is not None else 0, 0), 3)
            strikes = min(max(strikes if strikes is not None else 0, 0), 2)

            pitcher_id = cell(row, columns, "pitcherid")
            pitches.append(
                Pitch(
                    pitcher=name,
                    pitcher_key=pitcher_id or name,
                    team=cell(row, columns, "pitcherteam") or "UNKNOWN",
                    throws=normalize_side(cell(row, columns, "pitcherthrows")),
                    pitch_type=normalize_pitch_type(tagged, auto),
                    side=side,
                    height=height,
                    batter_side=normalize_side(cell(row, columns, "batterside")),
                    balls=balls,
                    strikes=strikes,
                    date=normalize_date(cell(row, columns, "date")),
                    velo=to_float(cell(row, columns, "relspeed")),
                    sz_bottom=to_float(cell(row, columns, "szbottom")),
                    sz_top=to_float(cell(row, columns, "sztop")),
                    pitch_call=cell(row, columns, "pitchcall"),
                )
            )

    return LoadReport(
        pitches=pitches,
        total_rows=total,
        dropped_no_location=dropped_location,
        dropped_no_pitcher=dropped_pitcher,
        auto_type_fallbacks=auto_fallbacks,
        missing_count_data=missing_counts,
        missing_columns=[name for name in ("pitcherteam", "batterside", "balls", "strikes")
                         if name not in columns],
    )


# ---------------------------------------------------------------------------
# Attack zones
# ---------------------------------------------------------------------------


@dataclass
class Box:
    half_width: float
    bottom: float
    top: float

    def contains(self, side: float, height: float) -> bool:
        return abs(side) <= self.half_width and self.bottom <= height <= self.top


@dataclass
class AttackZones:
    zone: Box
    heart: Box
    shadow: Box
    chase: Box
    dynamic: bool

    def classify(self, pitch: Pitch) -> str:
        if self.heart.contains(pitch.side, pitch.height):
            return "Heart"
        if self.shadow.contains(pitch.side, pitch.height):
            return "Shadow"
        if self.chase.contains(pitch.side, pitch.height):
            return "Chase"
        return "Waste"

    def in_zone(self, pitch: Pitch) -> bool:
        return self.zone.contains(pitch.side, pitch.height)


def build_zones(pitches: Sequence[Pitch], shadow_balls: float, chase_balls: float,
                fixed: bool) -> AttackZones:
    """
    Nested attack-zone rings. The zone box is the rule-book default unless the
    export carries per-batter StrikeZoneTop/Bottom columns, in which case the
    median of those (over this pitcher's pitches) bounds it instead.
    """
    bottom, top = DEFAULT_ZONE_BOTTOM, DEFAULT_ZONE_TOP
    dynamic = False

    if not fixed:
        tops = [p.sz_top for p in pitches if p.sz_top is not None]
        bottoms = [p.sz_bottom for p in pitches if p.sz_bottom is not None]
        # Only trust the columns when most rows have them and the box is sane.
        if len(tops) >= max(1, len(pitches) // 2) and len(bottoms) >= max(1, len(pitches) // 2):
            candidate_top = statistics.median(tops)
            candidate_bottom = statistics.median(bottoms)
            if 0.5 < candidate_bottom < candidate_top < 5.0:
                bottom, top = candidate_bottom, candidate_top
                dynamic = True

    half_width = DEFAULT_ZONE_HALF_WIDTH
    center = (top + bottom) / 2.0
    half_height = (top - bottom) / 2.0

    zone = Box(half_width, bottom, top)
    heart = Box(
        half_width * HEART_FRACTION,
        center - half_height * HEART_FRACTION,
        center + half_height * HEART_FRACTION,
    )
    shadow_pad = shadow_balls * BALL_WIDTH_FT
    shadow = Box(half_width + shadow_pad, bottom - shadow_pad, top + shadow_pad)
    chase_pad = chase_balls * BALL_WIDTH_FT
    chase = Box(
        shadow.half_width + chase_pad,
        shadow.bottom - chase_pad,
        shadow.top + chase_pad,
    )
    return AttackZones(zone=zone, heart=heart, shadow=shadow, chase=chase, dynamic=dynamic)


def is_nitro(pitch: Pitch) -> bool:
    return abs(pitch.side) <= NITRO_HALF_WIDTH and NITRO_BOTTOM <= pitch.height <= NITRO_TOP


# ---------------------------------------------------------------------------
# Metrics
# ---------------------------------------------------------------------------


@dataclass
class ZoneSplit:
    label: str
    count: int
    heart: float
    shadow: float
    chase: float
    waste: float
    in_zone: float
    nitro: float
    median_spread: Optional[float]
    mean_velo: Optional[float]

    @property
    def competitive(self) -> float:
        """Shadow + Chase — misses that still made the hitter decide."""
        return self.shadow + self.chase


def pct(part: int, whole: int) -> float:
    return 0.0 if whole == 0 else 100.0 * part / whole


def centroid(pitches: Sequence[Pitch]) -> Tuple[float, float]:
    return (
        statistics.fmean(p.side for p in pitches),
        statistics.fmean(p.height for p in pitches),
    )


def spreads_inches(pitches: Sequence[Pitch]) -> List[float]:
    """2D Euclidean distance of each pitch from its group centroid, in inches."""
    if not pitches:
        return []
    cx, cy = centroid(pitches)
    return [math.hypot(p.side - cx, p.height - cy) * 12.0 for p in pitches]


def summarize(label: str, pitches: Sequence[Pitch], zones: AttackZones) -> ZoneSplit:
    total = len(pitches)
    bands = Counter(zones.classify(p) for p in pitches)
    velos = [p.velo for p in pitches if p.velo is not None]
    spread = spreads_inches(pitches)
    return ZoneSplit(
        label=label,
        count=total,
        heart=pct(bands["Heart"], total),
        shadow=pct(bands["Shadow"], total),
        chase=pct(bands["Chase"], total),
        waste=pct(bands["Waste"], total),
        in_zone=pct(sum(1 for p in pitches if zones.in_zone(p)), total),
        nitro=pct(sum(1 for p in pitches if is_nitro(p)), total),
        median_spread=statistics.median(spread) if spread else None,
        mean_velo=statistics.fmean(velos) if velos else None,
    )


@dataclass
class ClusterRow:
    pitch_type: str
    batter_side: str
    count: int
    centroid_side_in: float
    centroid_height_ft: float
    mean_spread: float
    median_spread: float
    p90_spread: float


def cluster_rows(pitches: Sequence[Pitch], min_pitches: int) -> List[ClusterRow]:
    groups: Dict[Tuple[str, str], List[Pitch]] = defaultdict(list)
    for pitch in pitches:
        groups[(pitch.pitch_type, pitch.batter_side)].append(pitch)

    rows: List[ClusterRow] = []
    for (pitch_type, side), members in groups.items():
        if len(members) < min_pitches:
            continue
        cx, cy = centroid(members)
        spread = sorted(spreads_inches(members))
        index = min(len(spread) - 1, int(math.ceil(0.9 * len(spread)) - 1))
        rows.append(
            ClusterRow(
                pitch_type=pitch_type,
                batter_side=side,
                count=len(members),
                centroid_side_in=cx * 12.0,
                centroid_height_ft=cy,
                mean_spread=statistics.fmean(spread),
                median_spread=statistics.median(spread),
                p90_spread=spread[index],
            )
        )
    rows.sort(key=lambda r: (-r.count, r.pitch_type, r.batter_side))
    return rows


@dataclass
class PitcherReport:
    name: str
    team: str
    throws: str
    dates: List[str]
    pitches: List[Pitch]
    zones: AttackZones
    overall: ZoneSplit
    by_pitch_type: List[ZoneSplit]
    by_leverage: List[ZoneSplit]
    by_hand: List[ZoneSplit]
    clusters: List[ClusterRow]
    min_pitches: int
    missing_columns: List[str]


def build_report(name: str, pitches: Sequence[Pitch], args,
                 missing_columns: Sequence[str] = ()) -> PitcherReport:
    zones = build_zones(pitches, args.shadow_balls, args.chase_balls, args.fixed_zone)

    type_counts = Counter(p.pitch_type for p in pitches)
    by_type: List[ZoneSplit] = []
    for pitch_type, _ in type_counts.most_common():
        subset = [p for p in pitches if p.pitch_type == pitch_type]
        by_type.append(summarize(pitch_type, subset, zones))

    by_leverage: List[ZoneSplit] = []
    for bucket in ("Ahead", "Behind/Even", "Other"):
        subset = [p for p in pitches if p.leverage == bucket]
        if subset:
            label = bucket if bucket != "Other" else "Other (0-0, 2-2, 3-2)"
            by_leverage.append(summarize(label, subset, zones))

    by_hand: List[ZoneSplit] = []
    for hand, label in (("R", "vs RHH"), ("L", "vs LHH"), ("S", "vs Switch"), ("?", "Unknown side")):
        subset = [p for p in pitches if p.batter_side == hand]
        if subset:
            by_hand.append(summarize(label, subset, zones))

    teams = Counter(p.team for p in pitches)
    throws = Counter(p.throws for p in pitches if p.throws in ("R", "L"))
    dates = sorted({p.date for p in pitches if p.date})

    return PitcherReport(
        name=name,
        team=teams.most_common(1)[0][0] if teams else "UNKNOWN",
        throws=throws.most_common(1)[0][0] if throws else "?",
        dates=dates,
        pitches=list(pitches),
        zones=zones,
        overall=summarize("All pitches", pitches, zones),
        by_pitch_type=by_type,
        by_leverage=by_leverage,
        by_hand=by_hand,
        clusters=cluster_rows(pitches, args.min_pitches),
        min_pitches=args.min_pitches,
        missing_columns=list(missing_columns),
    )


# ---------------------------------------------------------------------------
# Table rendering (one model, two renderers: terminal ASCII and Markdown)
# ---------------------------------------------------------------------------


@dataclass
class Table:
    title: str
    headers: List[str]
    rows: List[List[str]]
    aligns: List[str]  # 'l' or 'r' per column


def _pad(text: str, width: int, align: str) -> str:
    return text.rjust(width) if align == "r" else text.ljust(width)


def render_ascii(table: Table) -> str:
    widths = [len(h) for h in table.headers]
    for row in table.rows:
        for i, value in enumerate(row):
            widths[i] = max(widths[i], len(value))

    rule = "+" + "+".join("-" * (w + 2) for w in widths) + "+"
    lines = [table.title, rule]
    lines.append("| " + " | ".join(_pad(h, widths[i], "l") for i, h in enumerate(table.headers)) + " |")
    lines.append(rule)
    for row in table.rows:
        lines.append(
            "| " + " | ".join(_pad(v, widths[i], table.aligns[i]) for i, v in enumerate(row)) + " |"
        )
    lines.append(rule)
    return "\n".join(lines)


def render_markdown(table: Table) -> str:
    header = "| " + " | ".join(table.headers) + " |"
    divider = "| " + " | ".join("---:" if a == "r" else ":---" for a in table.aligns) + " |"
    body = ["| " + " | ".join(row) + " |" for row in table.rows]
    return "\n".join([f"**{table.title}**", "", header, divider, *body])


def fmt_pct(value: Optional[float]) -> str:
    return "-" if value is None else f"{value:.1f}%"


def fmt_num(value: Optional[float], digits: int = 1) -> str:
    return "-" if value is None else f"{value:.{digits}f}"


def zone_table(title: str, splits: Sequence[ZoneSplit], total: int, usage: bool) -> Table:
    headers = ["Group", "#"]
    aligns = ["l", "r"]
    if usage:
        headers.append("Usage%")
        aligns.append("r")
    headers += ["Zone%", "Heart%", "Shadow%", "Chase%", "Waste%", "Nitro%", "Med Spread (in)"]
    aligns += ["r"] * 7

    rows = []
    for split in splits:
        row = [split.label, str(split.count)]
        if usage:
            row.append(fmt_pct(pct(split.count, total)))
        row += [
            fmt_pct(split.in_zone),
            fmt_pct(split.heart),
            fmt_pct(split.shadow),
            fmt_pct(split.chase),
            fmt_pct(split.waste),
            fmt_pct(split.nitro),
            fmt_num(split.median_spread),
        ]
        rows.append(row)
    return Table(title=title, headers=headers, rows=rows, aligns=aligns)


def cluster_table(rows: Sequence[ClusterRow], min_pitches: int) -> Table:
    return Table(
        title=f"Cluster Precision — spread off pitch-type centroid (groups with >= {min_pitches} pitches)",
        headers=["Pitch Type", "vs", "#", "Centroid Side (in)", "Centroid Ht (ft)",
                 "Mean Spread (in)", "Median Spread (in)", "P90 (in)"],
        rows=[
            [
                r.pitch_type,
                r.batter_side,
                str(r.count),
                f"{r.centroid_side_in:+.1f}",
                fmt_num(r.centroid_height_ft, 2),
                fmt_num(r.mean_spread),
                fmt_num(r.median_spread),
                fmt_num(r.p90_spread),
            ]
            for r in rows
        ],
        aligns=["l", "l", "r", "r", "r", "r", "r", "r"],
    )


def build_tables(report: PitcherReport) -> List[Table]:
    total = report.overall.count
    return [
        zone_table("Attack Zones by Pitch Type", report.by_pitch_type, total, usage=True),
        cluster_table(report.clusters, report.min_pitches),
        zone_table("Count-Leverage Execution", report.by_leverage, total, usage=True),
        zone_table("Handedness Splits", report.by_hand, total, usage=True),
        zone_table("Overall", [report.overall], total, usage=False),
    ]


# ---------------------------------------------------------------------------
# Coach takeaways
# ---------------------------------------------------------------------------


def _split_by_label(splits: Sequence[ZoneSplit], label: str) -> Optional[ZoneSplit]:
    for split in splits:
        if split.label == label:
            return split
    return None


def takeaways(report: PitcherReport) -> List[str]:
    notes: List[str] = []
    # "Unclassified" is a tagging gap, not a pitch — it stays in the tables but
    # never earns a coaching recommendation.
    usable = [s for s in report.by_pitch_type
              if s.count >= report.min_pitches and s.label != "Unclassified"]

    # --- 1. Primary weapon command vs secondary dispersion --------------------
    if usable:
        primary = usable[0]
        primary_spread = _cluster_median(report, primary.label)
        notes.append(
            f"**Primary weapon — {primary.label}** ({primary.count} pitches, "
            f"{pct(primary.count, report.overall.count):.1f}% usage): "
            f"{primary.in_zone:.1f}% in-zone, {primary.heart:.1f}% Heart, "
            f"{primary.competitive:.1f}% Shadow+Chase, {primary.waste:.1f}% Waste"
            + (f", median cluster spread {primary_spread:.1f} in." if primary_spread is not None else ".")
        )

        secondaries = usable[1:]
        if secondaries and primary_spread is not None:
            fragments = []
            for split in secondaries:
                spread = _cluster_median(report, split.label)
                if spread is None:
                    continue
                delta = spread - primary_spread
                fragments.append(f"{split.label} {spread:.1f} in ({delta:+.1f} vs {primary.label})")
            if fragments:
                notes.append("**Secondary dispersion** — " + "; ".join(fragments) + ".")
                measured = [(split, _cluster_median(report, split.label)) for split in secondaries]
                measured = [(split, value) for split, value in measured if value is not None]
                widest = max(measured, key=lambda pair: pair[1], default=None)
                tightest = min(measured, key=lambda pair: pair[1], default=None)

                if widest is not None and widest[1] - primary_spread >= 2.0:
                    notes.append(
                        f"The {widest[0].label} is the loosest cluster on the card "
                        f"({widest[1]:.1f} in vs {primary_spread:.1f} in on the {primary.label}) — "
                        f"tighten it in side work before leaning on it in leverage counts."
                    )
                elif tightest is not None and primary_spread - tightest[1] >= 2.0:
                    # The most-used pitch is also the least repeatable — worth
                    # calling out, since usage is where the damage risk lives.
                    notes.append(
                        f"The most-used pitch is also the loosest: the {primary.label} scatters "
                        f"{primary_spread:.1f} in vs {tightest[1]:.1f} in on the {tightest[0].label}. "
                        f"Every secondary repeats better than the pitch being thrown most, so command "
                        f"of the {primary.label} — not the mix — is the limiting factor."
                    )
                else:
                    notes.append(
                        "Secondary clusters are within ~2 inches of the primary — the whole mix "
                        "repeats to a similar footprint, so location intent (not shape) is the lever."
                    )
        elif secondaries:
            notes.append(
                f"Only the {primary.label} cleared the {report.min_pitches}-pitch cluster threshold; "
                "treat secondary-pitch spread as unmeasured rather than good."
            )
    else:
        notes.append(
            f"No pitch type reached the {report.min_pitches}-pitch minimum — "
            "sample is too thin for pitch-level command conclusions."
        )

    # --- 2. Count-leverage discipline ----------------------------------------
    # A verdict needs enough pitches on BOTH sides of the comparison; below this
    # the percentages are real but swing wildly on one pitch, so only the
    # descriptive line is printed.
    compare_min = max(report.min_pitches, MIN_PITCHES_FOR_VERDICT)

    ahead = _split_by_label(report.by_leverage, "Ahead")
    behind = _split_by_label(report.by_leverage, "Behind/Even")
    if ahead and behind:
        nitro_delta = ahead.nitro - behind.nitro
        notes.append(
            f"**Count leverage** — Ahead (0-1/0-2/1-2): {ahead.nitro:.1f}% Nitro miss, "
            f"{ahead.competitive:.1f}% Shadow+Chase, {ahead.waste:.1f}% Waste. "
            f"Behind/Even (1-0/2-0/3-0/3-1/1-1/2-1): {behind.nitro:.1f}% Nitro miss, "
            f"{behind.competitive:.1f}% Shadow+Chase, {behind.waste:.1f}% Waste."
        )
        if ahead.count < compare_min or behind.count < compare_min:
            notes.append(
                f"Leverage sample is too thin for a verdict (ahead {ahead.count}, "
                f"behind/even {behind.count}; {compare_min}+ needed on both sides) — "
                "read those rates as description, not trend."
            )
        else:
            if nitro_delta >= 2.0:
                notes.append(
                    f"Putaway discipline is the issue: the Nitro-zone miss rate goes UP {nitro_delta:.1f} pts "
                    "when ahead. Misses in two-strike counts are leaking middle-middle instead of off the edge."
                )
            elif nitro_delta <= -2.0:
                notes.append(
                    f"Good leverage discipline — Nitro misses drop {abs(nitro_delta):.1f} pts when ahead; "
                    "the chase pitch is being finished below/off the zone."
                )
            else:
                notes.append(
                    "Nitro-miss rate is effectively flat across leverage — intent is not changing with the count."
                )

            if ahead.waste >= 25.0:
                notes.append(
                    f"But {ahead.waste:.1f}% of ahead-count pitches land in Waste — those are free takes. "
                    "The target is Shadow/Chase: close enough to be swung at."
                )
            if behind.heart >= 40.0:
                notes.append(
                    f"Behind/even, {behind.heart:.1f}% of pitches are in the Heart — that is 'get-me-over' mode. "
                    "Work the Shadow with the fastball to steal strikes without feeding the barrel."
                )
    elif ahead or behind:
        notes.append("Only one leverage bucket had pitches — count-leverage comparison unavailable.")
    else:
        reason = ("this export has no Balls/Strikes columns"
                  if {"balls", "strikes"} & set(report.missing_columns)
                  else "no pitch landed in a tracked ahead or behind/even count")
        notes.append(
            f"**Count leverage** — not measurable: {reason}, so every pitch fell into the "
            "0-0/2-2/3-2 bucket."
        )

    # --- 3. Handedness splits -------------------------------------------------
    rhh = _split_by_label(report.by_hand, "vs RHH")
    lhh = _split_by_label(report.by_hand, "vs LHH")
    if rhh and lhh:
        notes.append(
            f"**Handedness** — vs RHH ({rhh.count}p): {rhh.in_zone:.1f}% zone, {rhh.heart:.1f}% Heart, "
            f"{rhh.nitro:.1f}% Nitro, median spread {fmt_num(rhh.median_spread)} in. "
            f"vs LHH ({lhh.count}p): {lhh.in_zone:.1f}% zone, {lhh.heart:.1f}% Heart, "
            f"{lhh.nitro:.1f}% Nitro, median spread {fmt_num(lhh.median_spread)} in."
        )
        if rhh.count < compare_min or lhh.count < compare_min:
            notes.append(
                f"Handedness sample is too thin for a verdict (RHH {rhh.count}, LHH {lhh.count}; "
                f"{compare_min}+ needed on both sides) — read those splits as description, not trend."
            )
            return notes

        if rhh.median_spread is not None and lhh.median_spread is not None:
            gap = rhh.median_spread - lhh.median_spread
            if abs(gap) >= 1.5:
                looser, tighter = ("RHH", "LHH") if gap > 0 else ("LHH", "RHH")
                notes.append(
                    f"Command is measurably looser vs {looser} ({abs(gap):.1f} in more spread than vs {tighter}) — "
                    f"the {looser} plan is where side work should start."
                )
        nitro_gap = rhh.nitro - lhh.nitro
        if abs(nitro_gap) >= 3.0:
            worse = "RHH" if nitro_gap > 0 else "LHH"
            notes.append(
                f"Middle-middle leakage is {abs(nitro_gap):.1f} pts worse vs {worse} — "
                "check whether the glove-side/arm-side target is being missed back over the plate."
            )
        primary_label = usable[0].label if usable else None
        if primary_label:
            r_row = next((c for c in report.clusters if c.pitch_type == primary_label and c.batter_side == "R"), None)
            l_row = next((c for c in report.clusters if c.pitch_type == primary_label and c.batter_side == "L"), None)
            if r_row and l_row:
                shift = r_row.centroid_side_in - l_row.centroid_side_in
                notes.append(
                    f"{primary_label} centroid shifts {shift:+.1f} in horizontally from LHH to RHH "
                    f"(RHH {r_row.centroid_side_in:+.1f} in, LHH {l_row.centroid_side_in:+.1f} in) — "
                    + ("a real, intentional side-to-side plan."
                       if abs(shift) >= 3.0 else
                       "essentially the same target to both sides, so the handedness plan is not being executed.")
                )
    elif rhh or lhh:
        only = rhh or lhh
        notes.append(f"Only {only.label} appeared in this sample — no handedness comparison available.")

    return notes


def _cluster_median(report: PitcherReport, pitch_type: str) -> Optional[float]:
    """Median spread for a pitch type across both batter sides, pitch-weighted."""
    values: List[float] = []
    subset = [p for p in report.pitches if p.pitch_type == pitch_type]
    if len(subset) < report.min_pitches:
        return None
    for side in ("R", "L", "S", "?"):
        members = [p for p in subset if p.batter_side == side]
        if len(members) >= report.min_pitches:
            values.extend(spreads_inches(members))
    if not values:
        values = spreads_inches(subset)
    return statistics.median(values) if values else None


# ---------------------------------------------------------------------------
# Output
# ---------------------------------------------------------------------------


def zone_description(report: PitcherReport) -> List[str]:
    zones = report.zones
    source = "per-batter zone columns (median)" if zones.dynamic else "rule-book default"
    return [
        f"- **Strike zone box** ({source}): side ±{zones.zone.half_width:.2f} ft, "
        f"height {zones.zone.bottom:.2f}–{zones.zone.top:.2f} ft",
        f"- **Heart** (middle {HEART_FRACTION:.0%} of the zone): side ±{zones.heart.half_width:.2f} ft, "
        f"height {zones.heart.bottom:.2f}–{zones.heart.top:.2f} ft",
        f"- **Shadow** (out to {DEFAULT_SHADOW_BALLS:g} ball widths past the edge): "
        f"side ±{zones.shadow.half_width:.2f} ft, height {zones.shadow.bottom:.2f}–{zones.shadow.top:.2f} ft",
        f"- **Chase** (one more ball width beyond Shadow): side ±{zones.chase.half_width:.2f} ft, "
        f"height {zones.chase.bottom:.2f}–{zones.chase.top:.2f} ft",
        "- **Waste**: everything outside Chase",
        f"- **Nitro** (middle-middle sweet spot): side ±{NITRO_HALF_WIDTH:.2f} ft, "
        f"height {NITRO_BOTTOM:.2f}–{NITRO_TOP:.2f} ft",
    ]


def print_terminal(report: PitcherReport) -> None:
    dates = ", ".join(report.dates) if report.dates else "unknown date"
    header = f" {report.name} ({report.team}, throws {report.throws}) — {report.overall.count} pitches — {dates} "
    bar = "=" * max(len(header), 60)
    print()
    print(bar)
    print(header)
    print(bar)
    for table in build_tables(report):
        print()
        print(render_ascii(table))
    print()
    print("COACH TAKEAWAYS")
    print("-" * 60)
    for note in takeaways(report):
        plain = note.replace("**", "")
        print(f"  * {plain}")


def markdown_report(report: PitcherReport, source_file: str, load: LoadReport) -> str:
    dates = ", ".join(report.dates) if report.dates else "unknown"
    lines = [
        f"# Pitch Execution Report — {report.name}",
        "",
        f"- **Team:** {report.team}",
        f"- **Throws:** {report.throws}",
        f"- **Session date(s):** {dates}",
        f"- **Pitches analyzed:** {report.overall.count}",
        f"- **Source file:** `{os.path.basename(source_file)}`",
        f"- **Generated:** {dt.datetime.now().strftime('%Y-%m-%d %H:%M')}",
        "",
        "## Zone Definitions",
        "",
        *zone_description(report),
        "",
        "## Metrics",
        "",
    ]
    for table in build_tables(report):
        lines.append(render_markdown(table))
        lines.append("")

    lines += ["## Coach Takeaways", ""]
    for note in takeaways(report):
        lines.append(f"- {note}")
    lines.append("")

    lines += [
        "## Data Quality Notes",
        "",
        f"- Rows in source file: {load.total_rows}",
        f"- Dropped — missing PlateLocSide/PlateLocHeight: {load.dropped_no_location}",
        f"- Dropped — missing Pitcher name: {load.dropped_no_pitcher}",
        f"- Pitch type taken from AutoPitchType (TaggedPitchType blank/Undefined): {load.auto_type_fallbacks}",
        f"- Rows with missing/unparseable Balls or Strikes (defaulted to 0-0): {load.missing_count_data}",
    ]
    if load.missing_columns:
        lines.append(
            f"- Columns absent from this export (metrics using them are degraded): "
            f"{', '.join(load.missing_columns)}"
        )
    lines.append("")
    lines.append(
        "_Spread = 2D Euclidean distance from each pitch's own (pitch type × batter side) "
        "centroid, converted to inches. Median is the repeatability read; mean is pulled by "
        "the one pitch that got away._"
    )
    lines.append("")
    return "\n".join(lines)


def write_report(report: PitcherReport, source_file: str, load: LoadReport, outdir: str) -> str:
    if len(report.dates) == 1 and re.fullmatch(r"\d{4}-\d{2}-\d{2}", report.dates[-1]):
        date_tag = report.dates[-1]
    elif len(report.dates) == 1:
        date_tag = slugify(report.dates[-1])
    else:
        date_tag = dt.date.today().isoformat()
    filename = f"Report_{slugify(report.name)}_{date_tag}.md"
    path = os.path.join(outdir, filename)
    os.makedirs(outdir, exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(markdown_report(report, source_file, load))
    return path


# ---------------------------------------------------------------------------
# Interactive selection
# ---------------------------------------------------------------------------


def prompt(message: str) -> str:
    if not sys.stdin.isatty():
        return ""
    try:
        return input(message).strip()
    except (EOFError, KeyboardInterrupt):
        print()
        raise SystemExit("Cancelled.")


def choose_file(explicit: Optional[str], interactive: bool) -> str:
    if explicit:
        if not os.path.isfile(explicit):
            raise SystemExit(f"ERROR: no such file: {explicit}")
        return explicit

    candidates = sorted(
        (f for f in os.listdir(".") if f.lower().endswith(".csv")),
        key=lambda f: (-os.path.getsize(f), f),
    )
    if not candidates:
        raise SystemExit(
            "ERROR: no .csv files found in the current directory. "
            "Pass a path: python3 trackman_pitcher_report.py <file.csv>"
        )
    if len(candidates) == 1 or not interactive:
        print(f"Using CSV: {candidates[0]}")
        return candidates[0]

    print("\nCSV files in this directory:")
    for i, name in enumerate(candidates, 1):
        size_kb = os.path.getsize(name) / 1024.0
        print(f"  [{i}] {name}  ({size_kb:,.0f} KB)")
    answer = prompt(f"\nSelect a file [1-{len(candidates)}] (Enter = 1): ") or "1"
    try:
        index = int(answer)
        if not 1 <= index <= len(candidates):
            raise ValueError
    except ValueError:
        raise SystemExit(f"ERROR: '{answer}' is not a valid file number.")
    return candidates[index - 1]


def group_pitchers(pitches: Sequence[Pitch]) -> List[Tuple[str, str, int]]:
    """(pitcher name, team, pitch count), highest volume first."""
    counts: Counter = Counter()
    teams: Dict[str, Counter] = defaultdict(Counter)
    for pitch in pitches:
        counts[pitch.pitcher] += 1
        teams[pitch.pitcher][pitch.team] += 1
    return [
        (name, teams[name].most_common(1)[0][0], count)
        for name, count in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    ]


def group_teams(pitches: Sequence[Pitch]) -> List[Tuple[str, int, int]]:
    """(team label, pitch count, pitcher count), highest volume first."""
    counts: Counter = Counter()
    arms: Dict[str, set] = defaultdict(set)
    for pitch in pitches:
        counts[pitch.team] += 1
        arms[pitch.team].add(pitch.pitcher)
    return [
        (team, count, len(arms[team]))
        for team, count in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    ]


def team_label_source(load: LoadReport) -> str:
    """Per spec: PitcherTeam, else PitcherThrows, else just the pitcher list."""
    if "pitcherteam" not in load.missing_columns:
        return "PitcherTeam"
    return "PitcherThrows"


def apply_team_fallback(pitches: Sequence[Pitch], load: LoadReport) -> None:
    """When PitcherTeam is absent, group by handedness so the menu still works."""
    if "pitcherteam" not in load.missing_columns:
        return
    for pitch in pitches:
        pitch.team = f"{pitch.throws}HP" if pitch.throws in ("R", "L") else "UNKNOWN"


def select_pitchers(pitches: Sequence[Pitch], args, interactive: bool) -> List[str]:
    """Return the list of pitcher names to report on."""
    pitcher_rows = group_pitchers(pitches)
    team_rows = group_teams(pitches)

    if args.all:
        return [name for name, _, count in pitcher_rows if count >= args.min_pitches]

    if args.pitcher:
        needle = args.pitcher.lower()
        matches = [name for name, _, _ in pitcher_rows if needle in name.lower()]
        if not matches:
            raise SystemExit(
                f"ERROR: no pitcher matching '{args.pitcher}'. Available: "
                + ", ".join(name for name, _, _ in pitcher_rows[:20])
            )
        if len(matches) > 1 and not interactive:
            raise SystemExit(
                f"ERROR: '{args.pitcher}' matches {len(matches)} pitchers: {', '.join(matches)}"
            )
        return matches[:1] if len(matches) == 1 else matches

    if args.team:
        needle = args.team.lower()
        selected = [name for name, team, count in pitcher_rows
                    if needle in team.lower() and count >= args.min_pitches]
        if not selected:
            raise SystemExit(
                f"ERROR: no team matching '{args.team}'. Available: "
                + ", ".join(team for team, _, _ in team_rows)
            )
        return selected

    if not interactive:
        return [pitcher_rows[0][0]]

    # ---- Menu -------------------------------------------------------------
    print("\nTEAMS (by pitch volume)")
    for i, (team, count, arms) in enumerate(team_rows, 1):
        print(f"  [T{i}] {team:<16} {count:>5} pitches   {arms} pitcher(s)")

    print("\nPITCHERS (by pitch volume)")
    shown = pitcher_rows if args.show_all else pitcher_rows[:25]
    for i, (name, team, count) in enumerate(shown, 1):
        print(f"  [{i:>2}] {name:<28} {team:<16} {count:>5} pitches")
    if len(shown) < len(pitcher_rows):
        print(f"       ... and {len(pitcher_rows) - len(shown)} more (re-run with --show-all)")

    top_name, _, top_count = pitcher_rows[0]
    answer = prompt(
        f"\nSelect a pitcher [1-{len(shown)}], a team [T1-T{len(team_rows)}], "
        f"'A' for every pitcher, or Enter for {top_name} ({top_count} pitches): "
    )

    if not answer:
        return [top_name]
    if answer.upper() == "A":
        return [name for name, _, count in pitcher_rows if count >= args.min_pitches]
    if answer.upper().startswith("T"):
        try:
            index = int(answer[1:])
            team = team_rows[index - 1][0]
        except (ValueError, IndexError):
            raise SystemExit(f"ERROR: '{answer}' is not a valid team selection.")
        return [name for name, t, count in pitcher_rows if t == team and count >= args.min_pitches]
    try:
        index = int(answer)
        return [shown[index - 1][0]]
    except (ValueError, IndexError):
        raise SystemExit(f"ERROR: '{answer}' is not a valid pitcher selection.")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


def parse_args(argv: Optional[Sequence[str]] = None):
    parser = argparse.ArgumentParser(
        description="Advanced pitch-execution report from a TrackMan CSV export.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument("csv", nargs="?", help="TrackMan CSV path (prompts/scans ./ if omitted)")
    parser.add_argument("--pitcher", help="Pitcher name (case-insensitive substring match)")
    parser.add_argument("--team", help="Report every pitcher on this team (substring match)")
    parser.add_argument("--all", action="store_true", help="Report every pitcher in the file")
    parser.add_argument("--outdir", default=".", help="Directory for the Markdown reports")
    parser.add_argument("--min-pitches", type=int, default=5,
                        help="Minimum pitches for a cluster/pitcher to be reported")
    parser.add_argument("--shadow-balls", type=float, default=DEFAULT_SHADOW_BALLS,
                        help="Ball widths the Shadow extends past the zone edge")
    parser.add_argument("--chase-balls", type=float, default=DEFAULT_CHASE_BALLS,
                        help="Ball widths the Chase extends past the Shadow edge")
    parser.add_argument("--fixed-zone", action="store_true",
                        help="Always use the rule-book zone, ignoring per-batter zone columns")
    parser.add_argument("--no-interactive", action="store_true", help="Never prompt; use defaults")
    parser.add_argument("--show-all", action="store_true", help="Show every pitcher in the menu")
    parser.add_argument("--quiet", action="store_true", help="Write the Markdown only, skip terminal tables")
    return parser.parse_args(argv)


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = parse_args(argv)
    interactive = not args.no_interactive and sys.stdin.isatty()

    path = choose_file(args.csv, interactive)
    load = load_pitches(path)

    if not load.pitches:
        raise SystemExit(
            f"ERROR: no usable pitches in {os.path.basename(path)} "
            f"({load.total_rows} rows read, {load.dropped_no_location} missing plate location)."
        )

    apply_team_fallback(load.pitches, load)

    print(f"\nLoaded {len(load.pitches)} located pitches from {os.path.basename(path)} "
          f"({load.total_rows} rows; {load.dropped_no_location} dropped for missing plate location).")
    if load.missing_columns:
        print(f"Note: columns absent from this export: {', '.join(load.missing_columns)} "
              f"(grouping teams by {team_label_source(load)}).")

    names = select_pitchers(load.pitches, args, interactive)
    if not names:
        raise SystemExit(f"ERROR: no pitcher met the --min-pitches {args.min_pitches} threshold.")

    written: List[str] = []
    for name in names:
        subset = [p for p in load.pitches if p.pitcher == name]
        if len(subset) < args.min_pitches:
            print(f"Skipping {name}: {len(subset)} pitches (< --min-pitches {args.min_pitches}).")
            continue
        report = build_report(name, subset, args, load.missing_columns)
        if not args.quiet:
            print_terminal(report)
        written.append(write_report(report, path, load, args.outdir))

    print()
    for path_out in written:
        print(f"Wrote {path_out}")
    if not written:
        print("No reports written.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
