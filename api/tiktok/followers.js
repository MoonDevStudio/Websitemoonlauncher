const { readFileSync } = require("node:fs");
const path = require("node:path");
const { getFollowerCounts, getTikTokConfig } = require("../../lib/tiktok-followers");

function getAccounts() {
  const accounts = JSON.parse(readFileSync(path.join(process.cwd(), "data/streamers.json"), "utf8"));
  if (!Array.isArray(accounts) || accounts.some(profile =>
    !profile ||
    typeof profile.id !== "string" ||
    !/^[A-Za-z0-9_-]{1,64}$/.test(profile.id) ||
    typeof profile.tiktok !== "string" ||
    !/^[A-Za-z0-9._]{1,24}$/.test(profile.tiktok)
  )) throw new Error("Streamer profile data is invalid.");
  return accounts;
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=300");
  res.setHeader("X-Content-Type-Options", "nosniff");

  const config = getTikTokConfig();
  if (config.state !== "enabled") {
    return res.status(503).json({ error: "TikTok follower counts are not available." });
  }

  try {
    const profiles = getAccounts();
    const counts = await getFollowerCounts(config, profiles);
    return res.status(200).json({ profiles: counts });
  } catch (error) {
    console.error("Could not load TikTok follower counts:", error);
    return res.status(502).json({ error: "Unable to load TikTok follower counts right now." });
  }
};
