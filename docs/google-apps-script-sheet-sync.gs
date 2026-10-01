/**
 * Hitter Stats -> Bama Baseball Stats live sync.
 *
 * Paste this into the hitter stats spreadsheet's Apps Script editor
 * (Extensions > Apps Script), fill in the two constants below, then wire up
 * an installable "On edit" trigger (see README.md's "Hitter Stats Google
 * Sheet Sync" section — a simple/auto-detected onEdit(e) can't make the
 * outbound HTTP call this needs, it has to be an installable trigger).
 *
 * What it does: on every edit anywhere in the workbook, converts both the
 * Totals and QAB sheets to CSV text (same shape as File > Download > CSV)
 * and POSTs them as JSON to the app's sync webhook. The app re-derives every
 * rate stat from the raw counts itself — it doesn't trust this sheet's own
 * AVG/EX%/etc formulas — so this only needs to ship the raw columns
 * faithfully.
 *
 * Syncs on *every* edit, not just ones on the Totals/QAB tabs themselves —
 * those two are formula-driven off the individual per-player tabs, and
 * Google Sheets' onEdit only fires for the cell a person directly typed
 * into, never for a cell that merely recalculated as a side effect. So the
 * actual edit always lands on some other tab, and Totals/QAB only change a
 * moment later via formula — there's no reliable way to tell from the event
 * alone whether that recalculation is "done", so this just re-reads and
 * re-syncs Totals/QAB on every edit, trusting Sheets to have already
 * recalculated them by the time this function runs (same guarantee any
 * spreadsheet automation like this relies on).
 */

// The deployed app's sync webhook. Same shape as the Vercel URL used
// elsewhere in this project (e.g. the Trackman cron endpoint).
const SYNC_WEBHOOK_URL = "https://bama-baseball-stats.vercel.app/api/webhooks/sheet-sync";

// Must exactly match the SHEET_SYNC_SECRET env var set on Vercel.
const SYNC_SECRET = "REPLACE_ME";

// Tab names as they appear at the bottom of the spreadsheet. Update these if
// the real tabs are named differently.
const TOTALS_SHEET_NAME = "Totals";
const QAB_SHEET_NAME = "QAB";

function onEditInstallable(e) {
  try {
    syncNow();
  } catch (err) {
    SpreadsheetApp.getActiveSpreadsheet().toast("Sync failed: " + err, "Bama Baseball Stats", 10);
    throw err;
  }
}

function syncNow() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const totalsSheet = ss.getSheetByName(TOTALS_SHEET_NAME);
  const qabSheet = ss.getSheetByName(QAB_SHEET_NAME);

  if (!totalsSheet) {
    throw new Error('No sheet named "' + TOTALS_SHEET_NAME + '" — update TOTALS_SHEET_NAME at the top of this script.');
  }

  const payload = {
    totalsCsv: sheetToCsv(totalsSheet),
    qabCsv: qabSheet ? sheetToCsv(qabSheet) : null,
  };

  const response = UrlFetchApp.fetch(SYNC_WEBHOOK_URL, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + SYNC_SECRET },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  const status = response.getResponseCode();
  if (status !== 200) {
    throw new Error("Webhook returned HTTP " + status + ": " + response.getContentText());
  }

  const result = JSON.parse(response.getContentText());
  SpreadsheetApp.getActiveSpreadsheet().toast(
    "Synced " + result.matched.length + " hitter(s)" + (result.errors && result.errors.length ? " — " + result.errors.length + " error(s), check Apps Script logs" : ""),
    "Bama Baseball Stats",
    5
  );
  if (result.errors && result.errors.length) {
    Logger.log(JSON.stringify(result.errors));
  }
}

/** Converts a sheet's full data range to CSV text, quoting any cell that needs it — same convention as a normal CSV export. */
function sheetToCsv(sheet) {
  const data = sheet.getDataRange().getValues();
  return data
    .map(function (row) {
      return row
        .map(function (cell) {
          const s = cell === null || cell === undefined ? "" : String(cell);
          return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
        })
        .join(",");
    })
    .join("\n");
}
