const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync, readdirSync } = require("node:fs");

const pagePath = "strimer-top-moonlauncher.html";
const html = readFileSync(pagePath, "utf8");
const config = JSON.parse(readFileSync("vercel.json", "utf8"));
const profiles = JSON.parse(readFileSync("data/streamers.json", "utf8"));
const streamerRoleForPosition = require("../assets/streamer-roles");
const parseTikTokUsername = require("../assets/tiktok-username");

test("streamer page route rewrites and is included in sitemap", () => {
  assert.ok(config.rewrites.some(route =>
    route.source === "/strimer-top-moonlauncher" &&
    route.destination === "/strimer-top-moonlauncher.html"
  ));
  assert.ok(readFileSync("api/sitemap.js", "utf8").includes('"/strimer-top-moonlauncher"'));
});

test("streamer profiles use the supplied photos and TikTok accounts", () => {
  assert.ok(existsSync("foto-website/strimer-moonlauncher-utama.jpg"));
  assert.ok(existsSync("foto-website/strimer-kedua-moonlauncher.jpg"));
  assert.ok(existsSync("foto-website/strimer-ketiga-moonlauncher.jpg"));
  assert.match(html, /src="\/foto-website\/strimer-moonlauncher-utama\.jpg"/);
  assert.match(html, /src="\/foto-website\/strimer-kedua-moonlauncher\.jpg"/);
  assert.match(html, /src="\/foto-website\/strimer-ketiga-moonlauncher\.jpg"/);
  assert.equal((html.match(/class="streamer-photo-frame"/g) || []).length, 3);
  assert.match(html, /href="https:\/\/www\.tiktok\.com\/@izameiru"/);
  assert.match(html, /href="https:\/\/www\.tiktok\.com\/@masyogbae"/);
  assert.match(html, /href="https:\/\/www\.tiktok\.com\/@stylnzzmc"/);
  assert.match(html, /Streamer utama/);
  assert.match(html, /Streamer kedua/);
  assert.match(html, /Streamer ketiga/);
  assert.match(html, /Nama akun/);
  assert.match(html, /jumlah pengikut dari API resmi TikTok jika akun sudah terhubung/);
  assert.match(html, /data-follower-count/);
  const css = readFileSync("assets/site.css", "utf8");
  assert.match(css, /\.streamer-photo-frame\s*\{[^}]*aspect-ratio:\s*4\s*\/\s*5/s);
  assert.match(css, /\.streamer-photo-frame img\s*\{[^}]*object-fit:\s*contain/s);
});

test("TikTok usernames accept handles and profile URLs, but reject unrelated links", () => {
  assert.equal(parseTikTokUsername("izameiru"), "izameiru");
  assert.equal(parseTikTokUsername("@masyogbae"), "masyogbae");
  assert.equal(parseTikTokUsername("https://www.tiktok.com/@izameiru"), "izameiru");
  assert.equal(parseTikTokUsername("https://tiktok.com/@masyogbae/?lang=id"), "masyogbae");
  assert.equal(parseTikTokUsername("https://example.com/@izameiru"), null);
  assert.equal(parseTikTokUsername("https://www.tiktok.com/@"), null);
  assert.equal(parseTikTokUsername("https://www.tiktok.com/@name/video/123"), null);
});

test("streamer data powers the public page and admin panel", () => {
  assert.equal(profiles.length, 3);
  profiles.forEach(profile => assert.ok(existsSync(profile.image.slice(1))));
  assert.ok(profiles.some(profile => profile.tiktok === "izameiru"));
  assert.ok(profiles.some(profile => profile.tiktok === "masyogbae"));
  assert.ok(profiles.some(profile =>
    profile.id === "stylnzzmc" &&
    profile.position === 3 &&
    profile.role === "Streamer ketiga" &&
    profile.tiktok === "stylnzzmc"
  ));
  assert.equal(streamerRoleForPosition(3), "Streamer ketiga");
  assert.equal(streamerRoleForPosition(4), "Streamer keempat");
  assert.equal(streamerRoleForPosition(11), "Streamer ke-11");
  assert.match(html, /data-streamers/);
  const siteScript = readFileSync("assets/site.js", "utf8");
  assert.match(siteScript, /fetch\("\/data\/streamers\.json"/);
  assert.match(siteScript, /terdaftar sebagai \$\{profile\.role\.toLocaleLowerCase\(\)\}/);
  assert.match(siteScript, /api\/tiktok\/followers/);
  assert.match(siteScript, /Pengikut TikTok/);

  const admin = readFileSync("admin/index.html", "utf8");
  assert.match(admin, /id="streamer-form"/);
  assert.match(admin, /id="streamer-role" value="Assigned automatically" disabled/);
  assert.match(admin, /id="streamer-photo"/);
  assert.match(admin, /TikTok username or profile URL/);
  assert.match(admin, /src="\/assets\/tiktok-username\.js"/);
  assert.match(admin, /websiteToken\s*=\s*data\.websiteToken/);
  assert.match(admin, /websiteTokenError\s*=\s*data\.websiteTokenError/);
  assert.match(admin, /Set ADMIN_GITHUB_TOKEN in Vercel with Contents: Read and write access/);
  assert.match(admin, /writeStreamerProfiles/);
  assert.match(admin, /WEBSITE_GITHUB_TOKEN needs Contents: Read and write access/);
  assert.match(admin, /Connected to website main; streamer profiles synced/);
  assert.match(admin, /waitForPublishedStreamerProfile/);
  assert.match(admin, /Profile saved to main and verified on the public streamer page/);
  assert.match(readFileSync("api/admin/session.js", "utf8"), /ADMIN_GITHUB_TOKEN \|\| WEBSITE_GITHUB_TOKEN/);
});

test("public navigation places the streamer page beside Download", () => {
  const publicPages = readdirSync(".").filter(file => file.endsWith(".html"));
  const adjacentLinks = /<a href="\/download"(?: aria-current="page")?>(?:Download|Unduh)<\/a>\s*<a href="\/strimer-top-moonlauncher"(?: aria-current="page")?>Top streamers<\/a>/;

  publicPages.forEach(file => assert.match(readFileSync(file, "utf8"), adjacentLinks, file));
});
