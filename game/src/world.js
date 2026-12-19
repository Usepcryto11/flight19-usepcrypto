// world.js — the archipelago: islands, mail rings, the destination runway.
// Coordinates are metres. x grows east, z grows north, alt is metres above the sea.
// Heading 0 points north (+z), 90 points east (+x).

export const RUNWAY = {
  x: 0, zNear: 8150, zFar: 9150, halfWidth: 34, elevation: 26, headingDeg: 0,
  name: 'Lapangan Terbang Pulau Senja',
};

export const RINGS = [
  { x: 0,    z: 1050, alt: 330, r: 62, label: 'Selat Pertama' },
  { x: 680,  z: 2050, alt: 395, r: 62, label: 'Di Atas Kampung Nelayan' },
  { x: -540, z: 3150, alt: 310, r: 62, label: 'Lereng Gunung Api' },
  { x: 560,  z: 4300, alt: 460, r: 62, label: 'Menara Mercusuar' },
  { x: -720, z: 5350, alt: 340, r: 62, label: 'Kebun Kelapa' },
  { x: 0,    z: 6400, alt: 215, r: 62, label: 'Gerbang Terakhir' },
];

// Each island: centre, radius, peak height, character flags the renderer uses.
export const ISLANDS = [
  { x: -1280, z: 650,  r: 620, peak: 150, volcano: false, village: true,  palms: 14, name: 'Pulau Awal' },
  { x: 1380, z: 1250, r: 700, peak: 210, volcano: true,  village: false, palms: 10, name: 'Gunung Kecil' },
  { x: -1150, z: 2200, r: 760, peak: 170, volcano: false, village: true,  palms: 18, name: 'Kampung Nelayan' },
  { x: 1250, z: 2600, r: 560, peak: 130, volcano: false, village: true,  palms: 12, name: 'Pulau Pasir' },
  { x: -1780, z: 3550, r: 900, peak: 430, volcano: true,  village: false, palms: 8,  name: 'Gunung Berapi' },
  { x: 1150, z: 3950, r: 640, peak: 160, volcano: false, village: false, palms: 16, name: 'Pulau Mercusuar', lighthouse: true },
  { x: -1200, z: 4800, r: 720, peak: 190, volcano: false, village: true,  palms: 20, name: 'Kebun Kelapa' },
  { x: 1300, z: 5200, r: 820, peak: 300, volcano: true,  village: false, palms: 9,  name: 'Gunung Kembar' },
  { x: -1050, z: 6100, r: 600, peak: 140, volcano: false, village: true,  palms: 15, name: 'Desa Senja' },
  { x: 1100, z: 6650, r: 680, peak: 180, volcano: false, village: true,  palms: 13, name: 'Pulau Karang' },
  { x: 0,    z: 8700, r: 950, peak: 52,  volcano: false, village: true,  palms: 22, name: 'Pulau Senja', runwayIsland: true },
  { x: -1900, z: 8450, r: 800, peak: 260, volcano: true,  village: false, palms: 7,  name: 'Gunung Jauh' },
  { x: 1950, z: 9050, r: 760, peak: 200, volcano: false, village: false, palms: 11, name: 'Pulau Timur' },
];

// Small deterministic RNG so the painted world is identical on every load.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Smooth island height at a point (0 over open sea). Used for crash checks.
export function terrainHeightAt(x, z) {
  let best = 0;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.hypot(dx, dz);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      const h = isl.peak * t * t * (3 - 2 * t);
      if (h > best) best = h;
    }
  }
  if (onRunwayStrip(x, z, 130)) best = Math.min(best, RUNWAY.elevation);
  // Cleared approach corridor south of the threshold, so a glide path exists.
  if (Math.abs(x - RUNWAY.x) < 170 && z > RUNWAY.zNear - 900 && z < RUNWAY.zFar + 200) {
    best = Math.min(best, RUNWAY.elevation);
  }
  return best;
}

export function onRunwayStrip(x, z, pad = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth + pad &&
         z >= RUNWAY.zNear - pad && z <= RUNWAY.zFar + pad;
}

export function distanceToRing(state, ring) {
  return Math.hypot(ring.x - state.x, ring.z - state.z, ring.alt - state.alt);
}

// Bearing from the plane to a point, degrees clockwise from north.
export function bearingTo(state, x, z) {
  const deg = Math.atan2(x - state.x, z - state.z) * 180 / Math.PI;
  return (deg + 360) % 360;
}

export function headingDifference(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
