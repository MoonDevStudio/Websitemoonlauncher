const resumesAt = "2027-01-10T00:00:00+07:00";
const resumesAtTimestamp = Date.parse(resumesAt);

function isDownloadMaintenanceActive(now = Date.now()) {
  return now < resumesAtTimestamp;
}

function isPlatformDownloadMaintenanceActive(platform, now = Date.now()) {
  if (platform === "windows" || platform === "linux" || platform === "android") {
    return isDownloadMaintenanceActive(now);
  }
  return true;
}

function getDownloadMaintenanceStatus(now = Date.now()) {
  const active = isDownloadMaintenanceActive(now);
  return {
    active,
    resumesAt,
    platforms: {
      windows: active,
      linux: active,
      android: active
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
