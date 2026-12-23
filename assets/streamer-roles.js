function streamerRoleForPosition(position) {
  if (!Number.isInteger(position) || position < 1) {
    throw new RangeError("Streamer position must be a positive integer.");
  }
  if (position === 1) return "Streamer utama";
  if (position === 2) return "Streamer kedua";

  const ordinals = ["", "", "", "ketiga", "keempat", "kelima", "keenam", "ketujuh", "kedelapan", "kesembilan", "kesepuluh"];
  return ordinals[position] ? `Streamer ${ordinals[position]}` : `Streamer ke-${position}`;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = streamerRoleForPosition;
}
if (typeof window !== "undefined") {
  window.streamerRoleForPosition = streamerRoleForPosition;
}
