const crypto = require("node:crypto");

const repository = "moonlaunchermc/moonlauncher";
const supportedAsset = /\.(?:exe|appimage|apk)$/i;
const platformAssets = {
  windows: /\.exe$/i,
  linux: /\.appimage$/i,
  android: /\.apk$/i
};
const maxFileSize = 650 * 1024 * 1024;
const virusTotalApi = "https://www.virustotal.com/api/v3";
const resendApi = "https://api.resend.com/emails";

function getConfiguration() {
  const {
    VIRUSTOTAL_API_KEY,
    RESEND_API_KEY,
    RESEND_FROM_EMAIL,
    SCAN_REPORT_EMAIL,
    TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET_KEY,
    SCAN_JOB_SECRET,
    GITHUB_TOKEN,
    MOON_GITHUB_TOKEN,
    moon_github_token
  } = process.env;
  const githubToken = GITHUB_TOKEN || MOON_GITHUB_TOKEN || moon_github_token;
  const configured = Boolean(
    VIRUSTOTAL_API_KEY &&
    RESEND_API_KEY &&
    RESEND_FROM_EMAIL &&
    SCAN_REPORT_EMAIL &&
    TURNSTILE_SITE_KEY &&
    TURNSTILE_SECRET_KEY &&
    SCAN_JOB_SECRET && Buffer.byteLength(SCAN_JOB_SECRET) >= 32 &&
    githubToken
  );
  return {
    configured,
    virusTotalApiKey: VIRUSTOTAL_API_KEY,
    resendApiKey: RESEND_API_KEY,
    resendFrom: RESEND_FROM_EMAIL,
    reportEmail: SCAN_REPORT_EMAIL,
    turnstileSiteKey: TURNSTILE_SITE_KEY,
    turnstileSecret: TURNSTILE_SECRET_KEY,
    jobSecret: SCAN_JOB_SECRET,
    githubToken
  };
}

function setCommonHeaders(res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Origin");
}

function originIsAllowed(req) {
  const origin = req.headers?.origin;
  if (!origin || !req.headers?.host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return ["http:", "https:"].includes(parsedOrigin.protocol) &&
      parsedOrigin.host.toLowerCase() === String(req.headers.host).toLowerCase();
  } catch {
    return false;
  }
}

function signJob(payload, secret) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${signature}`;
}

function verifyJob(token, secret) {
  if (typeof token !== "string" || token.length > 2048) return null;
  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra) return null;
  const expected = crypto.createHmac("sha256", secret).update(encoded).digest();
  let actual;
  try {
    actual = Buffer.from(suppliedSignature, "base64url");
  } catch {
    return null;
  }
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (
      typeof payload.hash !== "string" ||
      !/^[a-f0-9]{64}$/.test(payload.hash) ||
      typeof payload.name !== "string" ||
      typeof payload.expires !== "number" ||
      payload.expires <= Date.now() ||
      typeof payload.releaseId !== "number" ||
      typeof payload.assetId !== "number"
    ) return null;
    return payload;
  } catch {
    return null;
  }
}

async function validateTurnstile(token, req, secret) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const fields = new URLSearchParams({ secret, response: token });
  const forwardedFor = req.headers?.["x-forwarded-for"];
  if (typeof forwardedFor === "string" && forwardedFor) {
    fields.set("remoteip", forwardedFor.split(",")[0].trim());
  }
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: fields
  });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true && result.action === "launcher_scan";
}

async function getOfficialAsset(releaseId, assetId, platform, token) {
  const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=30`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28"
    }
  });
  if (!response.ok) {
    throw new Error("Could not verify the official release asset.");
  }
  const releases = await response.json();
  if (!Array.isArray(releases)) throw new Error("GitHub returned an invalid release list.");
  const release = releases.find(item =>
    !item.draft && item.assets?.some(asset => platformAssets[platform].test(asset.name))
  );
  if (!release || release.id !== releaseId) {
    throw new Error("Only the latest published release asset for this platform can be scanned.");
  }
  const asset = release.assets?.find(item => item.id === assetId);
  if (release.draft || !asset || asset.state !== "uploaded" || !supportedAsset.test(asset.name)) {
    throw new Error("The selected file is not a published Moon Launcher release asset.");
  }
  return { asset, tagName: release.tag_name || release.name || "Moon Launcher" };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

async function sendScanEmail(config, job, stats, scanDate) {
  const reportUrl = `https://www.virustotal.com/gui/file/${job.hash}`;
  const detections = stats.malicious + stats.suspicious;
  const safeName = escapeHtml(job.name);
  const totalEngines = Object.values(stats).reduce(
    (sum, count) => sum + (Number.isInteger(count) ? count : 0),
    0
  );
  const otherEngines = Object.entries(stats).reduce(
    (sum, [name, count]) => sum + (!["malicious", "suspicious"].includes(name) && Number.isInteger(count) ? count : 0),
    0
  );
  const text = [
    "Moon Launcher VirusTotal scan report",
    "",
    `File: ${job.name}`,
    `Release: ${job.tagName}`,
    `SHA-256: ${job.hash}`,
    `Malicious detections: ${stats.malicious}`,
    `Suspicious detections: ${stats.suspicious}`,
    `Other engines: ${otherEngines}`,
    `Total engines: ${totalEngines}`,
    `VirusTotal report: ${reportUrl}`,
    "",
    "This is an external multi-engine report, not a guarantee that the file is safe. Detections can include false positives.",
    `Scan date: ${new Date(scanDate * 1000).toISOString()}`
  ].join("\n");
  const html = `<h2>Moon Launcher VirusTotal scan report</h2><p><strong>File:</strong> ${safeName}<br><strong>Release:</strong> ${escapeHtml(job.tagName)}<br><strong>SHA-256:</strong> <code>${job.hash}</code></p><ul><li>Malicious detections: ${stats.malicious}</li><li>Suspicious detections: ${stats.suspicious}</li><li>Total engines: ${totalEngines}</li></ul><p><a href="${reportUrl}">Open VirusTotal report</a></p><p>This external multi-engine report is not a guarantee that the file is safe. Detections can include false positives.</p><p>Scan date: ${new Date(scanDate * 1000).toISOString()}</p>`;
  const response = await fetch(resendApi, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `moonlauncher-${job.hash}-${scanDate}`
    },
    body: JSON.stringify({
      from: config.resendFrom,
      to: [config.reportEmail],
      subject: `Moon Launcher scan: ${detections} detections — ${job.name}`,
      text,
      html
    })
  });
  if (!response.ok) {
    return { ok: false };
  }
  return { ok: true };
}

module.exports = async function handler(req, res) {
  setCommonHeaders(res);
  if (req.method === "GET") {
    const config = getConfiguration();
    return res.status(200).json({
      configured: config.configured,
      siteKey: config.configured ? config.turnstileSiteKey : null,
      maxFileSize
    });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!originIsAllowed(req)) {
    return res.status(403).json({ error: "Cross-origin scan requests are not allowed." });
  }

  const config = getConfiguration();
  if (!config.configured) {
    return res.status(503).json({ error: "The VirusTotal scan and email service is not configured." });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (body.action === "start") {
    if (
      body.consent !== true ||
      !Object.hasOwn(platformAssets, body.platform) ||
      typeof body.fileName !== "string" ||
      body.fileName.length > 255 ||
      !Number.isSafeInteger(body.fileSize) ||
      body.fileSize < 1 ||
      body.fileSize > maxFileSize ||
      typeof body.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.sha256) ||
      !/^\d+$/.test(String(body.releaseId || "")) ||
      !/^\d+$/.test(String(body.assetId || ""))
    ) {
      return res.status(400).json({ error: "Consent, a valid file, and a published release asset are required." });
    }

    try {
      const captchaValid = await validateTurnstile(body.turnstileToken, req, config.turnstileSecret);
      if (!captchaValid) {
        return res.status(403).json({ error: "Complete the anti-abuse check again before starting the scan." });
      }

      const releaseId = Number(body.releaseId);
      const assetId = Number(body.assetId);
      const { asset, tagName } = await getOfficialAsset(releaseId, assetId, body.platform, config.githubToken);
      if (asset.name !== body.fileName || asset.size !== body.fileSize) {
        return res.status(400).json({ error: "The selected file name or size does not match the official release asset." });
      }
      const expectedDigest = typeof asset.digest === "string" && asset.digest.match(/^sha256:([a-f0-9]{64})$/i);
      if (!expectedDigest || expectedDigest[1].toLowerCase() !== body.sha256) {
        return res.status(409).json({
          error: "This GitHub release does not provide a matching SHA-256 digest, so its file cannot be verified for scanning."
        });
      }

      const uploadResponse = await fetch(`${virusTotalApi}/files/upload_url`, {
        headers: { "x-apikey": config.virusTotalApiKey }
      });
      if (!uploadResponse.ok) {
        return res.status(uploadResponse.status === 429 ? 429 : 502).json({
          error: "VirusTotal could not create an upload URL. Check the API plan and try again."
        });
      }
      const uploadPayload = await uploadResponse.json();
      const uploadUrl = new URL(uploadPayload.data);
      if (
        uploadUrl.protocol !== "https:" ||
        !["www.virustotal.com", "virustotal.com"].includes(uploadUrl.hostname)
      ) {
        return res.status(502).json({ error: "VirusTotal returned an unsupported upload URL." });
      }

      const jobToken = signJob({
        hash: body.sha256,
        name: asset.name,
        releaseId,
        assetId,
        tagName,
        expires: Date.now() + 30 * 60 * 1000
      }, config.jobSecret);

      return res.status(200).json({ uploadUrl: uploadUrl.href, jobToken });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The scan could not be started.";
      return res.status(502).json({ error: message });
    }
  }

  if (body.action === "report") {
    const job = verifyJob(body.jobToken, config.jobSecret);
    if (!job) return res.status(403).json({ error: "This scan request is invalid or has expired." });

    try {
      const response = await fetch(`${virusTotalApi}/files/${job.hash}`, {
        headers: { "x-apikey": config.virusTotalApiKey }
      });
      if (response.status === 404) {
        return res.status(202).json({ status: "pending", message: "VirusTotal is still processing the uploaded file." });
      }
      if (response.status === 429) {
        res.setHeader("Retry-After", "20");
        return res.status(429).json({ error: "VirusTotal rate limit reached. The scan can be checked again shortly." });
      }
      if (!response.ok) {
        return res.status(502).json({ error: "Could not retrieve the VirusTotal scan report." });
      }
      const payload = await response.json();
      const attributes = payload.data?.attributes;
      const stats = attributes?.last_analysis_stats;
      const scanDate = attributes?.last_analysis_date;
      if (
        !stats ||
        !Number.isInteger(stats.malicious) ||
        !Number.isInteger(stats.suspicious) ||
        !Number.isInteger(scanDate)
      ) {
        return res.status(202).json({ status: "pending", message: "VirusTotal has not finished analysing this file." });
      }

      const mail = await sendScanEmail(config, job, stats, scanDate);
      if (!mail.ok) {
        return res.status(502).json({ error: "The scan is ready, but the report email could not be sent." });
      }
      return res.status(200).json({
        status: "complete",
        stats,
        scanDate: new Date(scanDate * 1000).toISOString(),
        reportUrl: `https://www.virustotal.com/gui/file/${job.hash}`,
        emailSent: true
      });
    } catch {
      return res.status(502).json({ error: "Could not retrieve or email the VirusTotal scan report." });
    }
  }

  return res.status(400).json({ error: "Unknown scan action." });
};
