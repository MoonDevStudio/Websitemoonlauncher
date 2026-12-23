const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../api/admin/session");

const environmentNames = [
  "ADMIN_PASSWORD",
  "GITHUB_TOKEN",
  "ADMIN_GITHUB_TOKEN",
  "WEBSITE_GITHUB_TOKEN",
  "GITHUB_APP_ID",
  "GITHUB_INSTALLATION_ID",
  "GITHUB_APP_PRIVATE_KEY"
];

async function runSession(t, { websitePermissions = { push: true }, websiteStatus = 200, websiteToken = "new-admin-token" } = {}) {
  const originalEnvironment = Object.fromEntries(environmentNames.map(name => [name, process.env[name]]));
  const originalFetch = global.fetch;
  Object.assign(process.env, {
    ADMIN_PASSWORD: "test-admin-password",
    GITHUB_TOKEN: "launcher-token",
    ADMIN_GITHUB_TOKEN: websiteToken
  });
  delete process.env.WEBSITE_GITHUB_TOKEN;
  delete process.env.GITHUB_APP_ID;
  delete process.env.GITHUB_INSTALLATION_ID;
  delete process.env.GITHUB_APP_PRIVATE_KEY;

  const requests = [];
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), authorization: options.headers.Authorization });
    if (String(url).endsWith("/repos/moonlaunchermc/moonlauncher")) {
      return { ok: true, status: 200, json: async () => ({ full_name: "moonlaunchermc/moonlauncher" }) };
    }
    return {
      ok: websiteStatus >= 200 && websiteStatus < 300,
      status: websiteStatus,
      json: async () => ({
        full_name: "MoonDevStudio/Websitemoonlauncher",
        permissions: websitePermissions
      })
    };
  };
  t.after(() => {
    global.fetch = originalFetch;
    for (const name of environmentNames) {
      if (originalEnvironment[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnvironment[name];
    }
  });

  const result = {};
  const response = {
    setHeader() {},
    status(status) {
      result.status = status;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    }
  };
  await handler({ method: "POST", body: { password: "test-admin-password" } }, response);
  result.requests = requests;
  return result;
}

test("admin session validates ADMIN_GITHUB_TOKEN for website write access", async t => {
  const result = await runSession(t);
  assert.equal(result.status, 200);
  assert.equal(result.body.websiteToken, "new-admin-token");
  assert.equal(result.body.websiteTokenError, "");
  assert.ok(result.requests.some(request =>
    request.url.endsWith("/repos/MoonDevStudio/Websitemoonlauncher") &&
    request.authorization === "Bearer new-admin-token"
  ));
});

test("admin session reports missing website write permission without exposing the token", async t => {
  const result = await runSession(t, { websitePermissions: { push: false } });
  assert.equal(result.status, 200);
  assert.equal(result.body.websiteToken, "");
  assert.match(result.body.websiteTokenError, /ADMIN_GITHUB_TOKEN needs Contents: Read and write access/);
  assert.equal(JSON.stringify(result.body).includes("new-admin-token"), false);
});

test("admin session explains invalid website tokens", async t => {
  const result = await runSession(t, { websiteStatus: 401 });
  assert.equal(result.status, 200);
  assert.equal(result.body.websiteToken, "");
  assert.match(result.body.websiteTokenError, /invalid or expired/);
});
