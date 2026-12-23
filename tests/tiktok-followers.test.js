const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildAuthorizationUrl,
  createOAuthState,
  decryptTokenRecord,
  encryptTokenRecord,
  getFollowerCounts,
  getTikTokConfig,
  parseTokenResponse,
  storeAuthorizedAccount,
  validateTokenResponse,
  verifyOAuthState
} = require("../lib/tiktok-followers");

const environment = {
  TIKTOK_CLIENT_KEY: "test-client-key",
  TIKTOK_CLIENT_SECRET: "test-client-secret",
  TIKTOK_REDIRECT_URI: "https://moonlauncher.devs.surf/api/tiktok/callback",
  TIKTOK_STATE_SECRET: "state-secret-that-is-at-least-thirty-two-bytes-long",
  TIKTOK_TOKEN_ENCRYPTION_KEY: "encryption-secret-that-is-at-least-thirty-two-bytes",
  UPSTASH_REDIS_REST_URL: "https://moon-test.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "test-redis-token",
  VERCEL_ENV: "production"
};

const tokenData = {
  access_token: "access-token",
  refresh_token: "refresh-token",
  open_id: "tiktok-open-id",
  scope: "user.info.basic,user.info.stats",
  expires_in: 7200,
  refresh_expires_in: 15552000
};

test("TikTok integration requires complete HTTPS and encrypted-token configuration", () => {
  assert.equal(getTikTokConfig({}).state, "disabled");
  assert.equal(getTikTokConfig({
    ...environment,
    TIKTOK_TOKEN_ENCRYPTION_KEY: "short"
  }).state, "misconfigured");
  assert.equal(getTikTokConfig(environment).state, "enabled");
});

test("TikTok OAuth state is signed, account-bound, and time-limited", () => {
  const now = 1_800_000_000_000;
  const state = createOAuthState("izameiru", environment.TIKTOK_STATE_SECRET, now);
  assert.equal(verifyOAuthState(state, environment.TIKTOK_STATE_SECRET, now).accountId, "izameiru");
  assert.throws(() => verifyOAuthState(state, "another-secret-value-that-is-long-enough", now));
  assert.throws(() => verifyOAuthState(`${state}x`, environment.TIKTOK_STATE_SECRET, now));
  assert.throws(() => verifyOAuthState(state, environment.TIKTOK_STATE_SECRET, now + 11 * 60 * 1000));
});

test("TikTok authorization asks for the approved follower-statistics scope", () => {
  const config = getTikTokConfig(environment);
  const url = new URL(buildAuthorizationUrl(config, "izameiru"));
  assert.equal(url.origin, "https://www.tiktok.com");
  assert.equal(url.searchParams.get("scope"), "user.info.basic,user.info.stats");
  assert.equal(url.searchParams.get("client_key"), environment.TIKTOK_CLIENT_KEY);
  assert.equal(url.searchParams.get("redirect_uri"), environment.TIKTOK_REDIRECT_URI);
  assert.equal(verifyOAuthState(url.searchParams.get("state"), config.stateSecret).accountId, "izameiru");
});

test("TikTok tokens are encrypted at rest and require the stats grant", () => {
  const config = getTikTokConfig(environment);
  const tokens = validateTokenResponse(tokenData, 1_800_000_000_000);
  tokens.username = "izameiru";
  const encrypted = encryptTokenRecord(tokens, config.encryptionKey);
  assert.equal(encrypted.includes("access-token"), false);
  assert.deepEqual(decryptTokenRecord(encrypted, config.encryptionKey), tokens);
  assert.throws(() => decryptTokenRecord(encrypted, "a-different-secret-that-is-long-enough"));
  assert.throws(() => validateTokenResponse({ ...tokenData, scope: "user.info.basic" }));
});

test("TikTok OAuth token responses use the documented top-level format", async () => {
  const parsed = await parseTokenResponse({
    ok: true,
    json: async () => tokenData
  });
  assert.equal(parsed.access_token, tokenData.access_token);
  await assert.rejects(() => parseTokenResponse({
    ok: true,
    json: async () => ({ error: "invalid_request", error_description: "bad code" })
  }), /invalid token response/);
});

test("TikTok authorization stores counts only for the matching account", async () => {
  const config = getTikTokConfig(environment);
  const commands = [];
  const fetchImpl = async (url, options) => {
    if (String(url).includes("/v2/user/info/")) {
      return {
        ok: true,
        json: async () => ({
          data: { user: { open_id: "tiktok-open-id", username: "izameiru", follower_count: 4321 } },
          error: { code: "ok" }
        })
      };
    }
    commands.push(JSON.parse(options.body));
    return { ok: true, json: async () => ({ result: "OK" }) };
  };
  const snapshot = await storeAuthorizedAccount(
    config,
    { id: "izameiru", tiktok: "izameiru" },
    tokenData,
    fetchImpl,
    1_800_000_000_000
  );
  assert.deepEqual(snapshot, { followerCount: 4321, updatedAt: new Date(1_800_000_000_000).toISOString() });
  assert.equal(commands.length, 2);
  assert.equal(commands[0][0], "SET");
  assert.equal(commands[0][2].includes("access-token"), false);
  assert.equal(commands[1][0], "SET");
  await assert.rejects(() => storeAuthorizedAccount(
    config,
    { id: "masyogbae", tiktok: "masyogbae" },
    tokenData,
    fetchImpl,
    1_800_000_000_000
  ), /does not match/);
});

test("public follower lookup serves a fresh cached count without another TikTok request", async () => {
  const config = getTikTokConfig(environment);
  let command;
  const fetchImpl = async (_url, options) => {
    command = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({
        result: JSON.stringify({
          followerCount: 321,
          updatedAt: new Date(1_800_000_000_000).toISOString()
        })
      })
    };
  };
  const result = await getFollowerCounts(
    config,
    [{ id: "izameiru", tiktok: "izameiru" }],
    fetchImpl,
    1_800_000_000_000 + 5 * 60 * 1000
  );
  assert.deepEqual(result.izameiru, {
    followerCount: 321,
    updatedAt: new Date(1_800_000_000_000).toISOString(),
    status: "available"
  });
  assert.deepEqual(command, ["GET", "moon:tiktok:production:followers:izameiru"]);
});

test("stale TikTok counts refresh and persist the rotated refresh token", async () => {
  const config = getTikTokConfig(environment);
  const now = 1_800_000_000_000;
  const oldTokens = {
    accessToken: "expired-access-token",
    refreshToken: "old-refresh-token",
    openId: "tiktok-open-id",
    username: "izameiru",
    scope: ["user.info.basic", "user.info.stats"],
    accessExpiresAt: now - 1,
    refreshExpiresAt: now + 10_000_000
  };
  const storedTokens = encryptTokenRecord(oldTokens, config.encryptionKey);
  const commands = [];
  const fetchImpl = async (url, options = {}) => {
    if (String(url) === config.redisUrl) {
      const command = JSON.parse(options.body);
      commands.push(command);
      if (command[0] === "GET" && command[1].endsWith(":followers:izameiru")) {
        return { ok: true, json: async () => ({ result: null }) };
      }
      if (command[0] === "SET" && command[1].endsWith(":refresh-lock:izameiru")) {
        return { ok: true, json: async () => ({ result: "OK" }) };
      }
      if (command[0] === "GET" && command[1].endsWith(":auth:izameiru")) {
        return { ok: true, json: async () => ({ result: storedTokens }) };
      }
      return { ok: true, json: async () => ({ result: "OK" }) };
    }
    if (String(url).includes("/v2/oauth/token/")) {
      assert.equal(new URLSearchParams(options.body).get("refresh_token"), "old-refresh-token");
      return {
        ok: true,
        json: async () => ({
          ...tokenData,
          access_token: "new-access-token",
          refresh_token: "rotated-refresh-token"
        })
      };
    }
    assert.equal(options.headers.Authorization, "Bearer new-access-token");
    return {
      ok: true,
      json: async () => ({
        data: { user: { open_id: "tiktok-open-id", username: "izameiru", follower_count: 4322 } },
        error: { code: "ok" }
      })
    };
  };

  const result = await getFollowerCounts(
    config,
    [{ id: "izameiru", tiktok: "izameiru" }],
    fetchImpl,
    now
  );
  assert.equal(result.izameiru.followerCount, 4322);
  assert.equal(result.izameiru.status, "available");
  const authWrite = commands.find(command => command[0] === "SET" && command[1].endsWith(":auth:izameiru"));
  assert.ok(authWrite);
  assert.equal(decryptTokenRecord(authWrite[2], config.encryptionKey).refreshToken, "rotated-refresh-token");
  assert.ok(commands.some(command => command[0] === "EVAL"));
});
