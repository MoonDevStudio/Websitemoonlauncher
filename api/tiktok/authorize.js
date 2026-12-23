const { readFileSync } = require("node:fs");
const path = require("node:path");
const { buildAuthorizationUrl, getTikTokConfig } = require("../../lib/tiktok-followers");

function getAccounts() {
  const accounts = JSON.parse(readFileSync(path.join(process.cwd(), "data/streamers.json"), "utf8"));
  if (!Array.isArray(accounts)) throw new Error("Streamer profile data is invalid.");
  return accounts;
}

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const config = getTikTokConfig();
  if (config.state !== "enabled") {
    return res.status(503).json({ error: "TikTok follower integration is not configured." });
  }

  try {
    const accountId = typeof req.query?.account === "string" ? req.query.account : "";
    const account = getAccounts().find(profile =>
      profile &&
      profile.id === accountId &&
      typeof profile.tiktok === "string" &&
      /^[A-Za-z0-9._]{1,24}$/.test(profile.tiktok)
    );
    if (!account) return res.status(404).json({ error: "Streamer profile not found." });
    return res.redirect(302, buildAuthorizationUrl(config, account.id));
  } catch (error) {
    console.error("Could not start TikTok authorization:", error);
    return res.status(500).json({ error: "Unable to start TikTok authorization." });
  }
};
