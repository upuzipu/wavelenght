// Both the artwork and the server use the same coordinates on the semicircle.
const scoring = {
  max: 1000,
  width: 40,
  bands: [2, 3, 4, 3, 2],
  get margin() {
    return (this.width * this.bands.length) / 2;
  },
  points(target, guess) {
    // When the needle lies on a border, award the higher score.
    const distance = Math.abs(target - guess);
    const offset = Math.max(0, Math.ceil(distance / this.width - 0.5));
    return this.bands[Math.floor(this.bands.length / 2) + offset] ?? 0;
  },
};
if (typeof module !== "undefined") module.exports = scoring;
