// Seeded PRNG & deterministic 2D procedural noise utilities

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2D(ix, iz, seed = 1337) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function valueNoise2D(x, z, seed = 1337) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fade(fx);
  const uz = fade(fz);

  const n00 = hash2D(ix, iz, seed);
  const n10 = hash2D(ix + 1, iz, seed);
  const n01 = hash2D(ix, iz + 1, seed);
  const n11 = hash2D(ix + 1, iz + 1, seed);

  return lerp(lerp(n00, n10, ux), lerp(n01, n11, ux), uz);
}

export function fbm2D(x, z, seed = 1337, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq, seed + i * 97) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export const BIOMES = [
  {
    id: 'shrine',
    name: 'NEON SHRINE DISTRICT',
    accent: 0xff2e63,
    secondary: 0x00f5ff,
    groundTint: 0x1a1c2c,
  },
  {
    id: 'monolith',
    name: 'DATA-MONOLITH WASTES',
    accent: 0xa855f7,
    secondary: 0x38bdf8,
    groundTint: 0x161829,
  },
  {
    id: 'bamboo',
    name: 'CYBER BAMBOO GRID',
    accent: 0x10ffb0,
    secondary: 0x00e5ff,
    groundTint: 0x132227,
  },
];

export function sampleBiome(worldX, worldZ, seed) {
  const n1 = fbm2D(worldX * 0.0085, worldZ * 0.0085, seed + 501, 2);
  const n2 = fbm2D(worldX * 0.0085 + 17.3, worldZ * 0.0085 - 11.7, seed + 919, 2);
  if (n1 < 0.42) return BIOMES[0]; // Shrine
  if (n2 > 0.53) return BIOMES[2]; // Cyber Bamboo
  return BIOMES[1]; // Data Monolith
}
