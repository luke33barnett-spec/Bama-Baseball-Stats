/**
 * Shared "fill the row, don't leave blank space" sizing used by both
 * reports' dynamic layouts: given how many same-size boxes need to sit in
 * one row (capped at maxPerRow, after which it wraps to another row instead
 * of shrinking further), grows each box to use the available width when
 * there are few of them, and never below minBox or above maxBox.
 */
export function computeFillBoxWidth(
  count: number,
  opts: { availableWidth: number; maxPerRow: number; gap: number; minBox: number; maxBox: number }
): number {
  const perRow = Math.max(1, Math.min(count, opts.maxPerRow));
  const raw = (opts.availableWidth - (perRow - 1) * opts.gap) / perRow;
  return Math.min(opts.maxBox, Math.max(opts.minBox, raw));
}

export interface FillLayout {
  boxSize: number;
  perRow: number;
}

/**
 * The two-dimensional version of computeFillBoxWidth: also considers how
 * much vertical room there is for however many rows a given perRow choice
 * would need, so a handful of boxes wrap into fewer, bigger rows instead of
 * cramming into one skinny row and leaving the rest of the page blank below
 * it. Tries every row count from 1 up to maxPerRow and keeps whichever
 * yields the biggest box that still fits both budgets.
 */
export function computeFillLayout(
  count: number,
  opts: {
    availableWidth: number;
    maxPerRow: number;
    gap: number;
    minBox: number;
    maxBox: number;
    heightBudget: number;
    labelHeight: number; // fixed vertical space per row beyond the box itself (label text, padding)
    rowGap: number; // vertical gap between wrapped rows
    aspect: number; // box height = box width * aspect
  }
): FillLayout {
  if (count <= 0) return { boxSize: opts.minBox, perRow: 1 };

  const maxPerRow = Math.min(count, opts.maxPerRow);
  let best: FillLayout = { boxSize: 0, perRow: maxPerRow };
  for (let perRow = 1; perRow <= maxPerRow; perRow++) {
    const rows = Math.ceil(count / perRow);
    const widthBox = (opts.availableWidth - (perRow - 1) * opts.gap) / perRow;
    const heightBox = (opts.heightBudget - rows * opts.labelHeight - (rows - 1) * opts.rowGap) / (rows * opts.aspect);
    const boxSize = Math.min(opts.maxBox, widthBox, heightBox);
    if (boxSize > best.boxSize) best = { boxSize, perRow };
  }
  return { boxSize: Math.max(opts.minBox, best.boxSize), perRow: best.perRow };
}
