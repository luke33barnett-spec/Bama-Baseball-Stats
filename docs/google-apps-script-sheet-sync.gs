/**
 * Hitter Stats -> Bama Baseball Stats live sync.
 *
 * Paste this into the hitter stats spreadsheet's Apps Script editor
 * (Extensions > Apps Script), fill in the two constants below, then wire up
 * an installable "On edit" trigger (see README.md's "Hitter Stats Google
 * Sheet Sync" section — a simple/auto-detected onEdit(e) can't make the
 * outbound HTTP call this needs, it has to be an installable trigger).
 *
 * What it does: on every edit to either sheet, converts both the Totals and
 * QAB sheets to CSV text (same shape as File > Download > CSV) and POSTs
 * them as JSON to the app's sync webhook. The app re-derives every rate stat
 * from the raw counts itself — it doesn't trust this sheet's own AVG/EX%/etc
 * formulas — so this only needs to ship the raw columns faithfully.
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
    const editedSheetName = e && e.range ? e.range.getSheet().getName() : null;
    // Only worth a sync if the edit happened on one of the two sheets we
    // actually read — anything else (a notes tab, etc.) is a no-op.
    if (editedSheetName && editedSheetName !== TOTALS_SHEET_NAME && editedSheetName !== QAB_SHEET_NAME) {
      return;
    }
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
