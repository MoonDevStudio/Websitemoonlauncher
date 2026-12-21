const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getDownloadAbuseConfig,
  getClientIp,
  makeClientKey,
  enforceDownloadAbuse
} = require("../lib/download-abuse");

const redisEnvironment = {
  UPSTASH_REDIS_REST_URL: "https://moon-test.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "test-redis-token",
  DOWNLOAD_IP_HASH_SECRET: "test-ip-hash-secret-at-least-thirty-two-bytes",
  VERCEL_ENV: "production"
};

function redisResponse(result) {
  return { ok: true, status: 200, json: async () => ({ result }) };
}

test("download abuse protection requires all Upstash settings and a long hash secret", () => {
  assert.equal(getDownloadAbuseConfig({}).state, "disabled");
  assert.equal(getDownloadAbuseConfig({
    UPSTASH_REDIS_REST_URL: redisEnvironment.UPSTASH_REDIS_REST_URL
  }).state, "misconfigured");
  assert.equal(getDownloadAbuseConfig(redisEnvironment).state, "enabled");
  assert.equal(getDownloadAbuseConfig({
    ...redisEnvironment,
    DOWNLOAD_IP_HASH_SECRET: "short"
  }).state, "misconfigured");
});

test("client IPs are validated and hashed before becoming Redis keys", () => {
  const ip = "198.51.100.24";
  assert.equal(getClientIp({ "x-forwarded-for": ip }), ip);
  assert.equal(getClientIp({ "x-forwarded-for": `${ip}, 10.0.0.1` }), null);
  assert.equal(getClientIp({ "x-forwarded-for": "not-an-ip" }), null);
  assert.equal(getClientIp({}), null);
  assert.equal(
    makeClientKey(ip, redisEnvironment.DOWNLOAD_IP_HASH_SECRET, "production").includes(ip),
    false
  );
});

test("third qualifying violation produces a permanent ban", async () => {
  const requests = [];
  const fetchImpl = async (_url, options) => {
    const command = JSON.parse(options.body);
    requests.push(command);
    return redisResponse([21, 1, 3, "permanent", 0]);
  };

  const result = await enforceDownloadAbuse({
    headers: { "x-forwarded-for": "198.51.100.24" }
  }, "download", getDownloadAbuseConfig(redisEnvironment), fetchImpl);

  assert.deepEqual(result, {
    enabled: true,
    blocked: true,
    permanent: true,
    strikes: 3
  });
  assert.equal(requests.length, 1);
  assert.equal(JSON.stringify(requests).includes("198.51.100.24"), false);
});

test("the first qualifying violation creates a one-day temporary block", async () => {
  const fetchImpl = async (_url, options) => {
    const command = JSON.parse(options.body);
    return redisResponse([21, 1, 1, "temporary", 86400]);
  };

  const result = await enforceDownloadAbuse({
    headers: { "x-forwarded-for": "198.51.100.25" }
  }, "download", getDownloadAbuseConfig(redisEnvironment), fetchImpl);

  assert.deepEqual(result, {
    enabled: true,
    blocked: true,
    permanent: false,
    retryAfter: 86400,
    strikes: 1
  });
});

test("a temporary ban blocks requests and returns its remaining duration", async () => {
  let commandCount = 0;
  const fetchImpl = async (_url, options) => {
    commandCount += 1;
    JSON.parse(options.body);
    return redisResponse([0, 1, 1, "temporary", 3600]);
  };

  const result = await enforceDownloadAbuse({
    headers: { "x-forwarded-for": "2001:db8::1" }
  }, "download", getDownloadAbuseConfig(redisEnvironment), fetchImpl);

  assert.deepEqual(result, {
    enabled: true,
    blocked: true,
    permanent: false,
    retryAfter: 3600,
    strikes: 1
  });
  assert.equal(commandCount, 1);
});

test("invalid identifier attempts use the stricter five-minute threshold", async () => {
  const fetchImpl = async (_url, options) => {
    const command = JSON.parse(options.body);
    assert.match(command[4], /:count:invalid$/);
    assert.equal(command[7], 300);
    assert.equal(command[8], 10);
    return redisResponse([4, 0, 0, "none", 0]);
  };

  const result = await enforceDownloadAbuse({
    headers: { "x-forwarded-for": "198.51.100.26" }
  }, "invalid", getDownloadAbuseConfig(redisEnvironment), fetchImpl);

  assert.equal(result.blocked, false);
  assert.equal(result.count, 4);
});
