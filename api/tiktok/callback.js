const { readFileSync } = require("node:fs");
const path = require("node:path");
const {
  getTikTokConfig,
  requestToken,
  storeAuthorizedAccount,
  verifyOAuthState
} = require("../../lib/tiktok-followers");

function getAccounts() {
  const accounts = JSON.parse(readFileSync(path.join(process.cwd(), "data/streamers.json"), "utf8"));
  if (!Array.isArray(accounts)) throw new Error("Streamer profile data is invalid.");
  return accounts;
}

function getQueryValue(req, key) {
  const value = req.query?.[key];
  return typeof value === "string" ? value : "";
}

function redirectWithStatus(res, status) {
  res.setHeader("Location", `/strimer-top-moonlauncher?tiktok=${encodeURIComponent(status)}`);
  return res.status(302).end();
}

module.exports = async function handler(req, res) {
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

  let state;
  try {
    state = verifyOAuthState(getQueryValue(req, "state"), config.stateSecret);
  } catch {
    return res.status(400).json({ error: "TikTok authorization state is invalid or expired." });
  }

  if (getQueryValue(req, "error")) return redirectWithStatus(res, "denied");
  const code = getQueryValue(req, "code");
  if (!code || code.length > 4096) {
    return res.status(400).json({ error: "TikTok did not return an authorization code." });
  }

  try {
    const account = getAccounts().find(profile => profile && profile.id === state.accountId);
    if (!account || typeof account.tiktok !== "string") {
      return res.status(404).json({ error: "Streamer profile not found." });
    }
    const tokenData = await requestToken(config, {
      grant_type: "authorization_code",
      code,
      redirect_uri: config.redirectUri
    });
    await storeAuthorizedAccount(config, account, tokenData);
    return redirectWithStatus(res, "connected");
  } catch (error) {
    console.error(`TikTok authorization failed for ${state.accountId}:`, error);
    return redirectWithStatus(res, error.message.includes("does not match") ? "account-mismatch" : "error");
  }
};
