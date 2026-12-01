// A small seeded random generator (mulberry32) so a fixed seed always deals the same
// world: the same seed gives the same trees, the same spawns and the same weather,
// which is what makes the ?shot= scenes reproducible frame for frame.

/** Create a generator from an unsigned 32-bit seed. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** A number in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** An integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** One element of `items`. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
