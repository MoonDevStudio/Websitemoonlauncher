const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");

const pagePath = "strimer-top-moonlauncher.html";
const html = readFileSync(pagePath, "utf8");
const config = JSON.parse(readFileSync("vercel.json", "utf8"));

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
  assert.match(html, /src="\/foto-website\/strimer-moonlauncher-utama\.jpg"/);
  assert.match(html, /src="\/foto-website\/strimer-kedua-moonlauncher\.jpg"/);
  assert.equal((html.match(/class="streamer-photo-frame"/g) || []).length, 2);
  assert.match(html, /href="https:\/\/www\.tiktok\.com\/@izameiru"/);
  assert.match(html, /href="https:\/\/www\.tiktok\.com\/@masyogbae"/);
  assert.match(html, /Streamer utama/);
  assert.match(html, /Streamer kedua/);
  assert.match(html, /Nama akun/);
  assert.match(html, /jadwal siaran, jenis konten, dan jumlah pengikut tidak dicantumkan karena belum ada informasi terverifikasi/);
  const css = readFileSync("assets/site.css", "utf8");
  assert.match(css, /\.streamer-photo-frame\s*\{[^}]*aspect-ratio:\s*4\s*\/\s*5/s);
  assert.match(css, /\.streamer-photo-frame img\s*\{[^}]*object-fit:\s*contain/s);
});
