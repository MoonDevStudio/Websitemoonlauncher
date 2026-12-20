const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const {
  isDownloadMaintenanceActive,
  isPlatformDownloadMaintenanceActive,
  resumesAtTimestamp
} = require("../lib/download-maintenance");

const repository = "moonlaunchermc/moonlauncher";
const supportedAsset = /\.(?:exe|appimage|apk)$/i;

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (isDownloadMaintenanceActive()) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Retry-After", new Date(resumesAtTimestamp).toUTCString());
    return res.status(503).json({
      error: "Downloads are temporarily unavailable during scheduled maintenance.",
      resumesAt: new Date(resumesAtTimestamp).toISOString()
    });
  }

  const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.MOON_GITHUB_TOKEN || process.env.moon_github_token;
  if (!GITHUB_TOKEN) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({ error: "The release service is not configured." });
  }

  const releaseId = req.query?.releaseId;
  const assetId = req.query?.assetId;
  if (
    typeof releaseId !== "string" ||
    typeof assetId !== "string" ||
    !/^\d+$/.test(releaseId) ||
    !/^\d+$/.test(assetId)
  ) {
    return res.status(400).json({ error: "A valid release and asset are required." });
  }

  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    "X-GitHub-Api-Version": "2022-11-28"
  };

  try {
    const releaseResponse = await fetch(`https://api.github.com/repos/${repository}/releases/${releaseId}`, { headers });
    if (!releaseResponse.ok) {
      return res.status(releaseResponse.status === 404 ? 404 : 502).json({ error: "The requested release is unavailable." });
    }

    const release = await releaseResponse.json();
    const asset = release.assets?.find(item => String(item.id) === assetId);
    if (release.draft || !asset || asset.state !== "uploaded" || !supportedAsset.test(asset.name)) {
      return res.status(404).json({ error: "The requested release asset is unavailable." });
    }
    const platform = /\.apk$/i.test(asset.name)
      ? "android"
      : /\.appimage$/i.test(asset.name)
        ? "linux"
        : "windows";
    if (isPlatformDownloadMaintenanceActive(platform)) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(503).json({
        error: "Android downloads remain under maintenance."
      });
    }

    const downloadResponse = await fetch(`https://api.github.com/repos/${repository}/releases/assets/${assetId}`, {
      headers: {
        ...headers,
        Accept: "application/octet-stream"
      },
      redirect: "manual"
    });
    if ([302, 303].includes(downloadResponse.status)) {
      const location = downloadResponse.headers.get("location");
      if (!location) {
        return res.status(502).json({ error: "GitHub did not provide a release download URL." });
      }
      const destination = new URL(location);
      if (destination.protocol !== "https:" || !destination.hostname.endsWith(".githubusercontent.com")) {
        return res.status(502).json({ error: "GitHub provided an invalid release download URL." });
      }
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("Location", destination.href);
      return res.status(302).end();
    }

    if (!downloadResponse.ok || !downloadResponse.body) {
      return res.status(502).json({ error: "GitHub could not provide this release asset." });
    }

    const safeFilename = asset.name.replace(/[^\x20-\x7e]|["\\;]/g, "_");
    const encodedFilename = encodeURIComponent(asset.name).replace(/['()*]/g, character =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
    );
    res.statusCode = 200;
    res.setHeader("Content-Type", downloadResponse.headers.get("content-type") || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    const contentLength = downloadResponse.headers.get("content-length");
    if (contentLength && /^\d+$/.test(contentLength)) {
      res.setHeader("Content-Length", contentLength);
    }
    await pipeline(Readable.fromWeb(downloadResponse.body), res);
  } catch {
    if (!res.headersSent) {
      return res.status(502).json({ error: "The release download failed. Try again later." });
    }
    res.destroy();
  }
};
