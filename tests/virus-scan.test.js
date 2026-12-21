const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/virus-scan");

const configurationKeys = [
  "VIRUSTOTAL_API_KEY",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
  "SCAN_REPORT_EMAIL",
  "TURNSTILE_SITE_KEY",
  "TURNSTILE_SECRET_KEY",
  "SCAN_JOB_SECRET",
  "GITHUB_TOKEN",
  "MOON_GITHUB_TOKEN",
  "moon_github_token"
];

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

async function withoutScanConfiguration(run) {
  const original = Object.fromEntries(configurationKeys.map(key => [key, process.env[key]]));
  configurationKeys.forEach(key => delete process.env[key]);
  try {
    await run();
  } finally {
    configurationKeys.forEach(key => {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    });
  }
}

async function withScanConfiguration(run) {
  const values = {
    VIRUSTOTAL_API_KEY: "test-virus-key",
    RESEND_API_KEY: "test-resend-key",
    RESEND_FROM_EMAIL: "Moon Launcher <reports@example.test>",
    SCAN_REPORT_EMAIL: "owner@example.test",
    TURNSTILE_SITE_KEY: "test-site-key",
    TURNSTILE_SECRET_KEY: "test-turnstile-secret",
    SCAN_JOB_SECRET: "test-signing-secret-that-is-long-enough",
    GITHUB_TOKEN: "test-github-token"
  };
  const original = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  Object.assign(process.env, values);
  try {
    await run();
  } finally {
    Object.keys(values).forEach(key => {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    });
  }
}

test("scan status reports unavailable without exposing configuration secrets", async () => {
  await withoutScanConfiguration(async () => {
    const response = createResponse();
    await handler({ method: "GET", headers: { host: "example.test" } }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, {
      configured: false,
      siteKey: null,
      maxFileSize: 650 * 1024 * 1024
    });
  });

  test("scan verifies a published digest before issuing an upload job and emails the report", async () => {
    await withScanConfiguration(async () => {
      const originalFetch = global.fetch;
      const sha256 = "a".repeat(64);
      let emailRequest;
      global.fetch = async (url, options = {}) => {
        if (String(url).includes("challenges.cloudflare.com")) {
          return { ok: true, status: 200, json: async () => ({ success: true, action: "launcher_scan" }) };
        }
        if (String(url).includes("api.github.com")) {
          return {
            ok: true,
            status: 200,
            json: async () => [{
              id: 21,
              draft: false,
              tag_name: "v3.2.0",
              assets: [{
                id: 34,
                name: "MoonLauncher-Setup.exe",
                size: 5,
                state: "uploaded",
                digest: `sha256:${sha256}`
              }]
            }]
          };
        }
        if (String(url).endsWith("/files/upload_url")) {
          return { ok: true, status: 200, json: async () => ({ data: "https://www.virustotal.com/upload/signed" }) };
        }
        if (String(url).includes("/files/")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              data: {
                attributes: {
                  last_analysis_stats: { malicious: 2, suspicious: 1, harmless: 4, undetected: 50 },
                  last_analysis_date: 1735689600
                }
              }
            })
          };
        }
        if (String(url) === "https://api.resend.com/emails") {
          emailRequest = { headers: options.headers, body: JSON.parse(options.body) };
          return { ok: true, status: 200, json: async () => ({ id: "email-id" }) };
        }
        throw new Error(`Unexpected external request: ${url}`);
      };

      try {
        const startResponse = createResponse();
        await handler({
          method: "POST",
          headers: { host: "example.test", origin: "https://example.test" },
          body: {
            action: "start",
            consent: true,
            platform: "windows",
            fileName: "MoonLauncher-Setup.exe",
            fileSize: 5,
            sha256,
            releaseId: 21,
            assetId: 34,
            turnstileToken: "verified-token"
          }
        }, startResponse);
        assert.equal(startResponse.statusCode, 200);
        assert.equal(startResponse.body.uploadUrl, "https://www.virustotal.com/upload/signed");

        const reportResponse = createResponse();
        await handler({
          method: "POST",
          headers: { host: "example.test", origin: "https://example.test" },
          body: { action: "report", jobToken: startResponse.body.jobToken }
        }, reportResponse);
        assert.equal(reportResponse.statusCode, 200);
        assert.equal(reportResponse.body.stats.malicious, 2);
        assert.equal(reportResponse.body.emailSent, true);
        assert.deepEqual(emailRequest.body.to, ["owner@example.test"]);
        assert.match(emailRequest.body.text, /Malicious detections: 2/);
        assert.equal(emailRequest.headers["Idempotency-Key"], `moonlauncher-${sha256}-1735689600`);
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});

test("scan requests reject cross-origin calls and stay unavailable without configuration", async () => {
  await withoutScanConfiguration(async () => {
    const crossOrigin = createResponse();
    await handler({
      method: "POST",
      headers: { host: "example.test", origin: "https://attacker.example" },
      body: { action: "start" }
    }, crossOrigin);
    assert.equal(crossOrigin.statusCode, 403);

    const missingOrigin = createResponse();
    await handler({ method: "POST", headers: { host: "example.test" }, body: { action: "start" } }, missingOrigin);
    assert.equal(missingOrigin.statusCode, 403);

    const unconfigured = createResponse();
    await handler({
      method: "POST",
      headers: { host: "example.test", origin: "https://example.test" },
      body: { action: "start" }
    }, unconfigured);
    assert.equal(unconfigured.statusCode, 503);
  });
});
