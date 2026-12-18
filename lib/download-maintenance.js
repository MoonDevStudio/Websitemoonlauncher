const resumesAt = "2026-12-21T00:00:00+07:00";
const resumesAtTimestamp = Date.parse(resumesAt);

function isDownloadMaintenanceActive(now = Date.now()) {
  return now < resumesAtTimestamp;
}

module.exports = { isDownloadMaintenanceActive, resumesAt, resumesAtTimestamp };
