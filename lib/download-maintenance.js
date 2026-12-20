const resumesAt = "2026-12-20T14:02:00+07:00";
const resumesAtTimestamp = Date.parse(resumesAt);

function isDownloadMaintenanceActive(now = Date.now()) {
  return now < resumesAtTimestamp;
}

function isPlatformDownloadMaintenanceActive(platform, now = Date.now()) {
  if (platform === "android") return true;
  if (platform === "windows" || platform === "linux") return isDownloadMaintenanceActive(now);
  return true;
}

function getDownloadMaintenanceStatus(now = Date.now()) {
  const scheduledMaintenance = isDownloadMaintenanceActive(now);
  return {
    active: scheduledMaintenance,
    resumesAt,
    platforms: {
      windows: scheduledMaintenance,
      linux: scheduledMaintenance,
      android: true
    }
  };
}

module.exports = {
  getDownloadMaintenanceStatus,
  isDownloadMaintenanceActive,
  isPlatformDownloadMaintenanceActive,
  resumesAt,
  resumesAtTimestamp
};
