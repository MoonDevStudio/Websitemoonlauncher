const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const {
  getDownloadMaintenanceStatus,
  isDownloadMaintenanceActive,
  isPlatformDownloadMaintenanceActive,
  resumesAt,
  resumesAtTimestamp
} = require("../lib/download-maintenance");
const releaseDownloadHandler = require("../api/release-download");
const downloadMaintenanceHandler = require("../api/download-maintenance");

test("download maintenance ends at 14:02 WIB on December 20, 2026", () => {
  assert.equal(resumesAt, "2026-12-20T14:02:00+07:00");
  assert.ok(readFileSync("download.html", "utf8").includes(`datetime="${resumesAt}"`));
  assert.equal(isDownloadMaintenanceActive(resumesAtTimestamp - 1), true);
  assert.equal(isDownloadMaintenanceActive(resumesAtTimestamp), false);
  assert.equal(isDownloadMaintenanceActive(resumesAtTimestamp + 1), false);
  assert.deepEqual(getDownloadMaintenanceStatus(resumesAtTimestamp - 1).platforms, {
    windows: true,
    linux: true,
    android: true
  });
  assert.deepEqual(getDownloadMaintenanceStatus(resumesAtTimestamp).platforms, {
    windows: false,
    linux: false,
    android: true
  });
});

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
    },
    end() {
      this.ended = true;
      return this;
    }
  };
}

test("download endpoint blocks all assets before the scheduled resume time", async () => {
  const originalNow = Date.now;
  const originalFetch = global.fetch;
  const originalToken = process.env.GITHUB_TOKEN;
  const response = createResponse();

  Date.now = () => resumesAtTimestamp - 1;
  global.fetch = async () => {
    throw new Error("Asset lookup must not run during scheduled maintenance");
  };
  process.env.GITHUB_TOKEN = "test-token";
  try {
    await releaseDownloadHandler({
      method: "GET",
      query: { releaseId: "123", assetId: "456" }
    }, response);
  } finally {
    Date.now = originalNow;
    global.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }

  assert.equal(response.statusCode, 503);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.headers["Retry-After"], new Date(resumesAtTimestamp).toUTCString());
  assert.match(response.body.error, /scheduled maintenance/);
});

test("download endpoint keeps Android APKs blocked after Windows and Linux resume", async () => {
  const originalNow = Date.now;
  const originalFetch = global.fetch;
  const originalToken = process.env.GITHUB_TOKEN;
  const response = createResponse();
  let fetchCount = 0;

  Date.now = () => resumesAtTimestamp + 1;
  global.fetch = async () => {
    fetchCount += 1;
    return {
      ok: true,
      json: async () => ({
        draft: false,
        assets: [{ id: 456, name: "moon-launcher.apk", state: "uploaded" }]
      })
    };
  };
  process.env.GITHUB_TOKEN = "test-token";
  try {
    await releaseDownloadHandler({
      method: "GET",
      query: { releaseId: "123", assetId: "456" }
    }, response);
  } finally {
    Date.now = originalNow;
    global.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }

  assert.equal(response.statusCode, 503);
  assert.equal(response.body.error, "Android downloads remain under maintenance.");
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(fetchCount, 1);
});

test("Windows and Linux downloads resume at the scheduled time", () => {
  assert.equal(isPlatformDownloadMaintenanceActive("windows", resumesAtTimestamp), false);
  assert.equal(isPlatformDownloadMaintenanceActive("linux", resumesAtTimestamp), false);
  assert.equal(isPlatformDownloadMaintenanceActive("android", resumesAtTimestamp), true);
});

test("Windows and Linux assets redirect after scheduled maintenance", async () => {
  const originalNow = Date.now;
  const originalFetch = global.fetch;
  const originalToken = process.env.GITHUB_TOKEN;
  Date.now = () => resumesAtTimestamp + 1;
  process.env.GITHUB_TOKEN = "test-token";

  try {
    for (const [assetId, assetName] of [["456", "moon-launcher.exe"], ["789", "moon-launcher.AppImage"]]) {
      let fetchCount = 0;
      global.fetch = async () => {
        fetchCount += 1;
        if (fetchCount === 1) {
          return {
            ok: true,
            json: async () => ({
              draft: false,
              assets: [{ id: Number(assetId), name: assetName, state: "uploaded" }]
            })
          };
        }
        return {
          status: 302,
          headers: { get: name => name === "location" ? "https://release-assets.githubusercontent.com/download/test" : null }
        };
      };

      const response = createResponse();
      await releaseDownloadHandler({
        method: "GET",
        query: { releaseId: "123", assetId }
      }, response);

      assert.equal(response.statusCode, 302);
      assert.equal(response.headers.Location, "https://release-assets.githubusercontent.com/download/test");
      assert.equal(fetchCount, 2);
    }
  } finally {
    Date.now = originalNow;
    global.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
  }
});

test("download status endpoint returns an uncached status", async () => {
  const response = createResponse();

  await downloadMaintenanceHandler({ method: "GET" }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.body.active, isDownloadMaintenanceActive());
  assert.equal(response.body.resumesAt, resumesAt);
  assert.deepEqual(response.body.platforms, {
    windows: isDownloadMaintenanceActive(),
    linux: isDownloadMaintenanceActive(),
    android: true
  });
});

test("download page shows a live countdown", () => {
  const page = readFileSync("download.html", "utf8");
  assert.match(page, /data-download-countdown role="timer"/);
  assert.match(readFileSync("assets/site.js", "utf8"), /setInterval\(\(\) => \{\s*if \(!update\(\)\) return;/);
});

test("Download page no longer renders a VirusTotal scan panel", () => {
  const script = readFileSync("assets/site.js", "utf8");
  assert.doesNotMatch(script, /target\.append\(makeFileReputationCheck/);
  assert.doesNotMatch(readFileSync("download.html", "utf8"), /VirusTotal|file-reputation/);
});

test("VirusTotal scan implementation requires consent and distinguishes detector counts from probabilities", () => {
  const script = readFileSync("assets/site.js", "utf8");
  assert.match(script, /crypto\.subtle\.digest\("SHA-256", await file\.arrayBuffer\(\)\)/);
  assert.match(script, /https:\/\/www\.virustotal\.com\/gui\/file\/\$\{sha256\}/);
  assert.match(script, /consent\.checked/);
  assert.match(script, /not a virus probability/);
  assert.match(script, /file and scan results may be shared/);
  assert.match(script, /selectedFile\.size > maxReputationCheckSize/);

  const api = readFileSync("api/virus-scan.js", "utf8");
  assert.match(api, /body\.consent !== true/);
  assert.match(api, /asset\.digest/);
  assert.match(api, /Idempotency-Key/);
});
