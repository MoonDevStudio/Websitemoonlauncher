const crypto = require("node:crypto");
const { isIP } = require("node:net");

const policies = {
  download: { limit: 20, windowSeconds: 600 },
  invalid: { limit: 10, windowSeconds: 300 }
};
const strikeWindowSeconds = 7 * 24 * 60 * 60;
const temporaryBanSeconds = 24 * 60 * 60;
const permanentAfterStrikes = 3;

const countSignalScript = `
local existing = redis.call('GET', KEYS[1])
local currentStrikes = tonumber(redis.call('GET', KEYS[4]) or '0')
if existing == 'permanent' then return {0, 1, currentStrikes, 'permanent', 0} end
if existing == 'temporary' then
  local currentTtl = redis.call('TTL', KEYS[1])
  if currentTtl > 0 then return {0, 1, currentStrikes, 'temporary', currentTtl} end
end
local count = redis.call('INCR', KEYS[2])
if count == 1 then redis.call('EXPIRE', KEYS[2], ARGV[1]) end
if count <= tonumber(ARGV[2]) then return {count, 0, 0, 'none', 0} end
local marked = redis.call('SET', KEYS[3], '1', 'NX', 'EX', ARGV[1])
local strikes = tonumber(redis.call('GET', KEYS[4]) or '0')
if marked then
  strikes = redis.call('INCR', KEYS[4])
  if strikes == 1 then redis.call('EXPIRE', KEYS[4], ARGV[3]) end
  if strikes >= tonumber(ARGV[5]) then
    redis.call('SET', KEYS[1], 'permanent')
  else
    redis.call('SET', KEYS[1], 'temporary', 'EX', ARGV[4])
  end
end
local ban = redis.call('GET', KEYS[1])
if ban == 'permanent' then return {count, 1, strikes, 'permanent', 0} end
if ban == 'temporary' then return {count, 1, strikes, 'temporary', math.max(1, redis.call('TTL', KEYS[1]))} end
return {count, 1, strikes, 'temporary', math.max(1, redis.call('TTL', KEYS[2]))}
`;

function getDownloadAbuseConfig(env = process.env) {
  const values = [
    env.UPSTASH_REDIS_REST_URL,
    env.UPSTASH_REDIS_REST_TOKEN,
    env.DOWNLOAD_IP_HASH_SECRET
  ];
  const present = values.filter(Boolean).length;
  if (present === 0) return { state: "disabled" };
  if (present !== values.length) return { state: "misconfigured" };

  try {
    const url = new URL(env.UPSTASH_REDIS_REST_URL);
    if (
      url.protocol !== "https:" ||
      !url.hostname.endsWith(".upstash.io") ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.pathname !== "/" && url.pathname !== "")
    ) return { state: "misconfigured" };
    if (Buffer.byteLength(env.DOWNLOAD_IP_HASH_SECRET) < 32) {
      return { state: "misconfigured" };
    }
    return {
      state: "enabled",
      redisUrl: url.origin,
      redisToken: env.UPSTASH_REDIS_REST_TOKEN,
      hashSecret: env.DOWNLOAD_IP_HASH_SECRET,
      namespace: env.VERCEL_ENV || "local"
    };
  } catch {
    return { state: "misconfigured" };
  }
}

function getClientIp(headers) {
  const value = headers?.["x-forwarded-for"];
  if (typeof value !== "string") return null;
  const ip = value.trim();
  return isIP(ip) ? ip : null;
}

function makeClientKey(ip, secret, namespace) {
  const digest = crypto.createHmac("sha256", secret).update(ip).digest("hex");
  return `moon:download:${namespace}:${digest}`;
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

async function enforceDownloadAbuse(req, signal, config, fetchImpl = fetch) {
  if (config.state === "disabled") return { enabled: false, blocked: false };
  if (config.state !== "enabled" || !Object.hasOwn(policies, signal)) {
    throw new Error("Download abuse protection is not configured correctly.");
  }

  const ip = getClientIp(req.headers);
  if (!ip) throw new Error("Vercel did not provide a valid client IP.");
  const clientKey = makeClientKey(ip, config.hashSecret, config.namespace);

  const policy = policies[signal];
  const result = await redisCommand(config, [
    "EVAL",
    countSignalScript,
    4,
    `${clientKey}:ban`,
    `${clientKey}:count:${signal}`,
    `${clientKey}:triggered:${signal}`,
    `${clientKey}:strikes`,
    policy.windowSeconds,
    policy.limit,
    strikeWindowSeconds,
    temporaryBanSeconds,
    permanentAfterStrikes
  ], fetchImpl);
  if (!Array.isArray(result) || result.length !== 5) {
    throw new Error("Upstash returned an invalid rate-limit result.");
  }
  const count = Number(result[0]);
  const blocked = Number(result[1]) === 1;
  const strikes = Number(result[2]);
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    ![0, 1].includes(Number(result[1])) ||
    !Number.isInteger(strikes) ||
    strikes < 0
  ) {
    throw new Error("Upstash returned invalid rate-limit values.");
  }
  if (!blocked) return { enabled: true, blocked: false, count };
  if (result[3] === "permanent") {
    return { enabled: true, blocked: true, permanent: true, strikes };
  }
  const retryAfter = Number(result[4]);
  if (result[3] !== "temporary" || !Number.isInteger(retryAfter) || retryAfter < 1) {
    throw new Error("Upstash returned an invalid ban duration.");
  }
  return { enabled: true, blocked: true, permanent: false, retryAfter, strikes };
}

function sendAbuseResponse(res, result) {
  res.setHeader("Cache-Control", "no-store");
  if (result.permanent) {
    return res.status(403).json({
      error: "Downloads are blocked after repeated abnormal request activity."
    });
  }
  res.setHeader("Retry-After", String(result.retryAfter));
  return res.status(429).json({
    error: "Too many download requests. Access will be restored after the temporary block expires."
  });
}

module.exports = {
  getDownloadAbuseConfig,
  getClientIp,
  makeClientKey,
  enforceDownloadAbuse,
  sendAbuseResponse
};
