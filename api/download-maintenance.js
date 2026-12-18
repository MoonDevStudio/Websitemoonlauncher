const { isDownloadMaintenanceActive, resumesAt } = require("../lib/download-maintenance");

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).json({
    active: isDownloadMaintenanceActive(),
    resumesAt
  });
};
