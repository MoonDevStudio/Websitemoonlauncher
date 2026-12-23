function parseTikTokUsername(value) {
  if (typeof value !== "string") return null;
  const input = value.trim();
  if (!input) return null;

  let username = input;
  if (/^https?:\/\//i.test(input)) {
    let url;
    try {
      url = new URL(input);
    } catch {
      return null;
    }
    if (
      url.protocol !== "https:" ||
      !["tiktok.com", "www.tiktok.com"].includes(url.hostname) ||
      url.username ||
      url.password ||
      url.port
    ) return null;
    const match = url.pathname.match(/^\/@([A-Za-z0-9._]{1,24})\/?$/);
    if (!match) return null;
    username = match[1];
  } else {
    username = input.replace(/^@/, "");
  }

  return /^[A-Za-z0-9._]{1,24}$/.test(username) ? username : null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = parseTikTokUsername;
}
if (typeof window !== "undefined") {
  window.parseTikTokUsername = parseTikTokUsername;
}
