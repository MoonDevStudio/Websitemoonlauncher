const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const {
  isDownloadMaintenanceActive,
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
});

test("download endpoint blocks assets during maintenance", async () => {
  const originalNow = Date.now;
  const response = {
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

  Date.now = () => resumesAtTimestamp - 1;
  try {
    await releaseDownloadHandler({
      method: "GET",
      query: { releaseId: "123", assetId: "456" }
    }, response);
  } finally {
    Date.now = originalNow;
  }

  assert.equal(response.statusCode, 503);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.headers["Retry-After"], new Date(resumesAtTimestamp).toUTCString());
  assert.match(response.body.error, /scheduled maintenance/);
});

test("download status endpoint returns an uncached status", async () => {
  const response = {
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

  await downloadMaintenanceHandler({ method: "GET" }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.equal(response.body.active, isDownloadMaintenanceActive());
  assert.equal(response.body.resumesAt, resumesAt);
});

test("download page shows a live countdown", () => {
  const page = readFileSync("download.html", "utf8");
  assert.match(page, /data-download-countdown role="timer"/);
  assert.match(readFileSync("assets/site.js", "utf8"), /setInterval\(\(\) => \{\s*if \(!update\(\)\) return;/);
});
