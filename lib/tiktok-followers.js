const crypto = require("node:crypto");

const followerCacheSeconds = 60 * 60;
const authBaseUrl = "https://www.tiktok.com/v2/auth/authorize/";
const tokenUrl = "https://open.tiktokapis.com/v2/oauth/token/";
const userInfoUrl = "https://open.tiktokapis.com/v2/user/info/";
const releaseLockScript = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";

function getTikTokConfig(env = process.env) {
  const values = [
    env.TIKTOK_CLIENT_KEY,
    env.TIKTOK_CLIENT_SECRET,
    env.TIKTOK_REDIRECT_URI,
    env.TIKTOK_STATE_SECRET,
    env.TIKTOK_TOKEN_ENCRYPTION_KEY,
    env.UPSTASH_REDIS_REST_URL,
    env.UPSTASH_REDIS_REST_TOKEN
  ];
  const present = values.filter(Boolean).length;
  if (present === 0) return { state: "disabled" };
  if (present !== values.length) return { state: "misconfigured" };

  try {
    const redirectUri = new URL(env.TIKTOK_REDIRECT_URI);
    const redisUrl = new URL(env.UPSTASH_REDIS_REST_URL);
    if (
      redirectUri.protocol !== "https:" ||
      redirectUri.pathname !== "/api/tiktok/callback" ||
      redirectUri.search ||
      redirectUri.hash ||
      redirectUri.username ||
      redirectUri.password ||
      redisUrl.protocol !== "https:" ||
      !redisUrl.hostname.endsWith(".upstash.io") ||
      redisUrl.username ||
      redisUrl.password ||
      redisUrl.search ||
      redisUrl.hash ||
      (redisUrl.pathname !== "/" && redisUrl.pathname !== "") ||
      Buffer.byteLength(env.TIKTOK_STATE_SECRET) < 32 ||
      Buffer.byteLength(env.TIKTOK_TOKEN_ENCRYPTION_KEY) < 32
    ) return { state: "misconfigured" };

    return {
      state: "enabled",
      clientKey: env.TIKTOK_CLIENT_KEY,
      clientSecret: env.TIKTOK_CLIENT_SECRET,
      redirectUri: redirectUri.toString(),
      stateSecret: env.TIKTOK_STATE_SECRET,
      encryptionKey: env.TIKTOK_TOKEN_ENCRYPTION_KEY,
      redisUrl: redisUrl.origin,
      redisToken: env.UPSTASH_REDIS_REST_TOKEN,
      namespace: env.VERCEL_ENV || "local"
    };
  } catch {
    return { state: "misconfigured" };
  }
}

function accountKey(config, accountId, suffix) {
  return `moon:tiktok:${config.namespace}:${suffix}:${accountId}`;
}

function createOAuthState(accountId, secret, now = Date.now()) {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(accountId)) {
    throw new Error("Invalid TikTok account identifier.");
  }
  const payload = Buffer.from(JSON.stringify({
    accountId,
    issuedAt: now,
    nonce: crypto.randomBytes(24).toString("base64url")
  })).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function verifyOAuthState(state, secret, now = Date.now()) {
  if (typeof state !== "string" || state.length > 2048) {
    throw new Error("Invalid TikTok authorization state.");
  }
  const [payload, signature, extra] = state.split(".");
  if (!payload || !signature || extra !== undefined) {
    throw new Error("Invalid TikTok authorization state.");
  }
  const expected = crypto.createHmac("sha256", secret).update(payload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    throw new Error("Invalid TikTok authorization state.");
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    throw new Error("Invalid TikTok authorization state.");
  }

  let value;
  try {
    value = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new Error("Invalid TikTok authorization state.");
  }
  if (
    !value ||
    typeof value.accountId !== "string" ||
    !/^[A-Za-z0-9_-]{1,64}$/.test(value.accountId) ||
    !Number.isSafeInteger(value.issuedAt) ||
    value.issuedAt > now ||
    now - value.issuedAt > 10 * 60 * 1000 ||
    typeof value.nonce !== "string"
  ) throw new Error("TikTok authorization state has expired.");
  return value;
}

function buildAuthorizationUrl(config, accountId, now = Date.now()) {
  const url = new URL(authBaseUrl);
  url.search = new URLSearchParams({
    client_key: config.clientKey,
    response_type: "code",
    scope: "user.info.basic,user.info.stats",
    redirect_uri: config.redirectUri,
    state: createOAuthState(accountId, config.stateSecret, now),
    disable_auto_auth: "1"
  }).toString();
  return url.toString();
}

function encryptTokenRecord(value, secret) {
  const key = crypto.createHash("sha256").update(secret).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final()
  ]);
  return JSON.stringify({
    iv: iv.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: ciphertext.toString("base64url")
  });
}

function decryptTokenRecord(record, secret) {
  try {
    const value = JSON.parse(record);
    const key = crypto.createHash("sha256").update(secret).digest();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(value.iv, "base64url"));
    decipher.setAuthTag(Buffer.from(value.tag, "base64url"));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(value.ciphertext, "base64url")),
      decipher.final()
    ]).toString("utf8");
    const tokens = JSON.parse(plaintext);
    if (
      !tokens ||
      typeof tokens.accessToken !== "string" ||
      typeof tokens.refreshToken !== "string" ||
      typeof tokens.openId !== "string" ||
      typeof tokens.username !== "string" ||
      !Number.isSafeInteger(tokens.accessExpiresAt) ||
      !Number.isSafeInteger(tokens.refreshExpiresAt)
    ) throw new Error("Invalid token record.");
    return tokens;
  } catch {
    throw new Error("TikTok token record could not be decrypted.");
  }
}

async function redisCommand(config, command, fetchImpl = fetch) {
  const response = await fetchImpl(config.redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.redisToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(2500)
  });
  if (!response.ok) throw new Error(`Upstash REST returned HTTP ${response.status}.`);
  const payload = await response.json();
  if (!payload || payload.error || !Object.hasOwn(payload, "result")) {
    throw new Error("Upstash REST returned an invalid result.");
  }
  return payload.result;
}

async function parseTikTokResponse(response) {
  if (!response.ok) throw new Error(`TikTok returned HTTP ${response.status}.`);
  const payload = await response.json();
  const errorCode = payload?.error?.code || payload?.data?.error_code;
  if (!payload?.data || (errorCode && errorCode !== "ok" && Number(errorCode) !== 0)) {
    throw new Error("TikTok returned an invalid API response.");
  }
  return payload.data;
}

async function parseTokenResponse(response) {
  if (!response.ok) throw new Error(`TikTok returned HTTP ${response.status}.`);
  const payload = await response.json();
  const errorCode = typeof payload?.error === "string"
    ? payload.error
    : payload?.error?.code;
  if (
    !payload ||
    (errorCode && errorCode !== "ok") ||
    typeof payload.access_token !== "string"
  ) throw new Error("TikTok returned an invalid token response.");
  return payload;
}

function validateTokenResponse(data, now = Date.now()) {
  const scopes = typeof data.scope === "string"
    ? data.scope.split(/[,\s]+/).filter(Boolean)
    : [];
  const accessExpiresIn = Number(data.expires_in);
  const refreshExpiresIn = Number(data.refresh_expires_in);
  if (
    typeof data.access_token !== "string" ||
    typeof data.refresh_token !== "string" ||
    typeof data.open_id !== "string" ||
    !scopes.includes("user.info.stats") ||
    !Number.isSafeInteger(accessExpiresIn) ||
    accessExpiresIn < 1 ||
    !Number.isSafeInteger(refreshExpiresIn) ||
    refreshExpiresIn < 1
  ) throw new Error("TikTok did not grant the required follower-statistics permission.");

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    openId: data.open_id,
    scope: scopes,
    accessExpiresAt: now + accessExpiresIn * 1000,
    refreshExpiresAt: now + refreshExpiresIn * 1000
  };
}

async function requestToken(config, values, fetchImpl = fetch) {
  const body = new URLSearchParams({
    client_key: config.clientKey,
    client_secret: config.clientSecret,
    ...values
  });
  const response = await fetchImpl(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(8000)
  });
  return parseTokenResponse(response);
}

async function fetchTikTokUser(config, accessToken, fetchImpl = fetch) {
  const url = new URL(userInfoUrl);
  url.searchParams.set("fields", "open_id,username,follower_count");
  const response = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(8000)
  });
  const data = await parseTikTokResponse(response);
  const user = data.user;
  if (
    !user ||
    typeof user.open_id !== "string" ||
    typeof user.username !== "string" ||
    !Number.isSafeInteger(user.follower_count) ||
    user.follower_count < 0
  ) throw new Error("TikTok did not return a valid follower count.");
  return user;
}

function usernamesMatch(first, second) {
  return String(first).replace(/^@/, "").toLocaleLowerCase("en-US") ===
    String(second).replace(/^@/, "").toLocaleLowerCase("en-US");
}

async function storeAuthorizedAccount(config, account, tokenData, fetchImpl = fetch, now = Date.now()) {
  const tokens = validateTokenResponse(tokenData, now);
  const user = await fetchTikTokUser(config, tokens.accessToken, fetchImpl);
  if (user.open_id !== tokens.openId || !usernamesMatch(user.username, account.tiktok)) {
    throw new Error("The authorized TikTok account does not match this streamer profile.");
  }
  tokens.username = user.username;
  await redisCommand(config, [
    "SET",
    accountKey(config, account.id, "auth"),
    encryptTokenRecord(tokens, config.encryptionKey)
  ], fetchImpl);
  const snapshot = {
    followerCount: user.follower_count,
    updatedAt: new Date(now).toISOString()
  };
  await redisCommand(config, [
    "SET",
    accountKey(config, account.id, "followers"),
    JSON.stringify(snapshot)
  ], fetchImpl);
  return snapshot;
}

function readSnapshot(value) {
  if (typeof value !== "string") return null;
  try {
    const snapshot = JSON.parse(value);
    const timestamp = Date.parse(snapshot.updatedAt);
    if (
      !Number.isSafeInteger(snapshot.followerCount) ||
      snapshot.followerCount < 0 ||
      !Number.isFinite(timestamp)
    ) return null;
    return { followerCount: snapshot.followerCount, updatedAt: snapshot.updatedAt };
  } catch {
    return null;
  }
}

async function refreshAccessToken(config, account, tokens, fetchImpl, now) {
  if (tokens.refreshExpiresAt <= now) throw new Error("TikTok authorization has expired.");
  const data = await requestToken(config, {
    grant_type: "refresh_token",
    refresh_token: tokens.refreshToken
  }, fetchImpl);
  const refreshed = validateTokenResponse(data, now);
  if (refreshed.openId !== tokens.openId) {
    throw new Error("TikTok returned a different account while refreshing authorization.");
  }
  refreshed.username = tokens.username;
  await redisCommand(config, [
    "SET",
    accountKey(config, account.id, "auth"),
    encryptTokenRecord(refreshed, config.encryptionKey)
  ], fetchImpl);
  return refreshed;
}

async function getAccountFollowers(config, account, fetchImpl = fetch, now = Date.now()) {
  const followerKey = accountKey(config, account.id, "followers");
  const cached = readSnapshot(await redisCommand(config, ["GET", followerKey], fetchImpl));
  if (cached && now - Date.parse(cached.updatedAt) < followerCacheSeconds * 1000) {
    return { ...cached, status: "available" };
  }

  const lockKey = accountKey(config, account.id, "refresh-lock");
  const lockValue = crypto.randomUUID();
  const acquired = await redisCommand(config, ["SET", lockKey, lockValue, "NX", "EX", 45], fetchImpl);
  if (acquired !== "OK") {
    return cached
      ? { ...cached, status: "stale" }
      : { followerCount: null, updatedAt: null, status: "updating" };
  }

  try {
    const stored = await redisCommand(config, ["GET", accountKey(config, account.id, "auth")], fetchImpl);
    if (typeof stored !== "string") {
      return cached
        ? { ...cached, status: "stale" }
        : { followerCount: null, updatedAt: null, status: "not_connected" };
    }

    let tokens = decryptTokenRecord(stored, config.encryptionKey);
    if (tokens.accessExpiresAt <= now + 60_000) {
      tokens = await refreshAccessToken(config, account, tokens, fetchImpl, now);
    }
    const user = await fetchTikTokUser(config, tokens.accessToken, fetchImpl);
    if (user.open_id !== tokens.openId || !usernamesMatch(user.username, account.tiktok)) {
      throw new Error("TikTok account details no longer match this streamer profile.");
    }
    const snapshot = {
      followerCount: user.follower_count,
      updatedAt: new Date(now).toISOString()
    };
    await redisCommand(config, ["SET", followerKey, JSON.stringify(snapshot)], fetchImpl);
    return { ...snapshot, status: "available" };
  } catch (error) {
    console.error(`Could not refresh TikTok followers for ${account.id}:`, error);
    return cached
      ? { ...cached, status: "stale" }
      : { followerCount: null, updatedAt: null, status: "unavailable" };
  } finally {
    await redisCommand(config, ["EVAL", releaseLockScript, 1, lockKey, lockValue], fetchImpl);
  }
}

async function getFollowerCounts(config, accounts, fetchImpl = fetch, now = Date.now()) {
  const entries = await Promise.all(accounts.map(async account => [
    account.id,
    await getAccountFollowers(config, account, fetchImpl, now)
  ]));
  return Object.fromEntries(entries);
}

module.exports = {
  buildAuthorizationUrl,
  createOAuthState,
  decryptTokenRecord,
  encryptTokenRecord,
  fetchTikTokUser,
  followerCacheSeconds,
  getFollowerCounts,
  getTikTokConfig,
  parseTikTokResponse,
  parseTokenResponse,
  redisCommand,
  requestToken,
  storeAuthorizedAccount,
  validateTokenResponse,
  verifyOAuthState
};
