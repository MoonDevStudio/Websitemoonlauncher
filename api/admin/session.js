const crypto = require("node:crypto");

const repository = "moonlaunchermc/moonlauncher";
const websiteRepository = "MoonDevStudio/Websitemoonlauncher";

async function getWebsiteTokenAccess(token) {
  if (!token) {
    return {
      websiteToken: "",
      websiteTokenError: "Set ADMIN_GITHUB_TOKEN in Vercel with Contents: Read and write access to MoonDevStudio/Websitemoonlauncher."
    };
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${websiteRepository}`, {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28"
      },
      signal: AbortSignal.timeout(8000)
    });
    if (response.status === 401) {
      return {
        websiteToken: "",
        websiteTokenError: "ADMIN_GITHUB_TOKEN is invalid or expired. Update it in Vercel and redeploy."
      };
    }
    if (!response.ok) {
      return {
        websiteToken: "",
        websiteTokenError: "ADMIN_GITHUB_TOKEN cannot access MoonDevStudio/Websitemoonlauncher."
      };
    }

    const data = await response.json();
    if (
      typeof data.full_name !== "string" ||
      data.full_name.toLowerCase() !== websiteRepository.toLowerCase() ||
      data.permissions?.push !== true
    ) {
      return {
        websiteToken: "",
        websiteTokenError: "ADMIN_GITHUB_TOKEN needs Contents: Read and write access to MoonDevStudio/Websitemoonlauncher."
      };
    }
    return { websiteToken: token, websiteTokenError: "" };
  } catch {
    return {
      websiteToken: "",
      websiteTokenError: "Could not verify ADMIN_GITHUB_TOKEN with GitHub. Try signing in again."
    };
  }
}

function encodeBase64Url(value) {
  return Buffer.from(value).toString("base64url");
}

function createAppJwt(appId, privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = encodeBase64Url(JSON.stringify({ iss: appId, iat: now - 60, exp: now + 8 * 60 }));
  const message = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(message);
  return `${message}.${signer.sign(privateKey).toString("base64url")}`;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const {
    ADMIN_PASSWORD,
    GITHUB_TOKEN,
    ADMIN_GITHUB_TOKEN,
    WEBSITE_GITHUB_TOKEN,
    GITHUB_APP_ID,
    GITHUB_INSTALLATION_ID,
    GITHUB_APP_PRIVATE_KEY
  } = process.env;
  const hasAppCredentials = GITHUB_APP_ID && GITHUB_INSTALLATION_ID && GITHUB_APP_PRIVATE_KEY;
  if (!ADMIN_PASSWORD || (!GITHUB_TOKEN && !hasAppCredentials)) {
    return res.status(503).json({ error: "The admin panel is not configured in the Vercel environment." });
  }

  const provided = Buffer.from(String(req.body?.password || ""));
  const expected = Buffer.from(ADMIN_PASSWORD);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return res.status(401).json({ error: "The admin password is incorrect." });
  }
  const websiteAccess = await getWebsiteTokenAccess(ADMIN_GITHUB_TOKEN || WEBSITE_GITHUB_TOKEN);

  if (GITHUB_TOKEN) {
    try {
      const response = await fetch(`https://api.github.com/repos/${repository}`, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          "X-GitHub-Api-Version": "2022-11-28"
        }
      });

      if (!response.ok) {
        return res.status(502).json({ error: "The GitHub token is invalid or does not have access to the launcher repository." });
      }

      return res.status(200).json({
        token: GITHUB_TOKEN,
        ...websiteAccess,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString()
      });
    } catch {
      return res.status(502).json({ error: "Unable to verify the GitHub token. Try again." });
    }
  }

  try {
    const privateKey = GITHUB_APP_PRIVATE_KEY.replace(/\\n/g, "\n");
    const appJwt = createAppJwt(GITHUB_APP_ID, privateKey);
    const response = await fetch(`https://api.github.com/app/installations/${encodeURIComponent(GITHUB_INSTALLATION_ID)}/access_tokens`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${appJwt}`,
        "X-GitHub-Api-Version": "2022-11-28"
      },
      body: JSON.stringify({
        repositories: [repository.split("/")[1]],
        permissions: { contents: "write" }
      })
    });

    if (!response.ok) {
      return res.status(502).json({ error: "The GitHub App could not create a token. Check its installation and Contents: write permission." });
    }

    const { token, expires_at: expiresAt } = await response.json();
    return res.status(200).json({
      token,
      ...websiteAccess,
      expiresAt
    });
  } catch {
    return res.status(500).json({ error: "GitHub authentication failed. Check the GitHub App private key." });
  }
};