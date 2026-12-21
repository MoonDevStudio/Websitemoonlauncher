const repository = "moonlaunchermc/moonlauncher";
const supportedAsset = /\.(?:exe|appimage|apk)$/i;

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const GITHUB_TOKEN = process.env.GITHUB_TOKEN || process.env.MOON_GITHUB_TOKEN || process.env.moon_github_token;
  if (!GITHUB_TOKEN) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({ error: "The release service is not configured." });
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=30`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28"
      }
    });

    if (!response.ok) {
      return res.status(502).json({ error: "Unable to load launcher releases. Check the Vercel GITHUB_TOKEN access." });
    }

    const releases = await response.json();
    if (!Array.isArray(releases)) {
      return res.status(502).json({ error: "GitHub returned an invalid release list." });
    }

    const publicReleases = releases
      .filter(release => !release.draft && Array.isArray(release.assets))
      .map(release => ({
        id: release.id,
        name: release.name,
        tag_name: release.tag_name,
        body: release.body,
        created_at: release.created_at,
        published_at: release.published_at,
        html_url: null,
        assets: release.assets
          .filter(asset => supportedAsset.test(asset.name))
          .map(asset => ({
            id: asset.id,
            name: asset.name,
            digest: typeof asset.digest === "string" && /^sha256:[a-f0-9]{64}$/i.test(asset.digest)
              ? asset.digest.toLowerCase()
              : null,
            size: asset.size,
            updated_at: asset.updated_at,
            browser_download_url: `/api/release-download?releaseId=${encodeURIComponent(release.id)}&assetId=${encodeURIComponent(asset.id)}`
          }))
      }))
      .filter(release => release.assets.length > 0);

    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=120, stale-while-revalidate=300");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).json(publicReleases);
  } catch {
    return res.status(502).json({ error: "Unable to connect to GitHub Releases. Try again later." });
  }
};
