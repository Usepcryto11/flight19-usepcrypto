// render.js — paints the sunset strait: sky, sea glitter, islands, rings,
// runway, the mail plane in chase view, and the title / win / loss screens.
// A hand-rolled perspective projection keeps it dependency-free and offline.

import { ISLANDS, RINGS, RUNWAY, seededRandom } from './world.js';
import { drawTopHud, drawObjective, drawMinimap, drawInstrumentPanel, formatTime } from './hud.js';

export const VIEW = { w: 1280, h: 800, horizon: 372, focal: 720 };

// Clickable regions, shared with main.js so painting and clicking never drift.
export const BUTTONS = {
  difficulty: [
    { key: 'santai', x: 96, y: 470, w: 150, h: 52, label: 'Santai' },
    { key: 'normal', x: 262, y: 470, w: 150, h: 52, label: 'Normal' },
    { key: 'badai', x: 428, y: 470, w: 150, h: 52, label: 'Badai' },
  ],
  start: { x: 96, y: 544, w: 482, h: 66, label: '✈  TERBANG SEKARANG' },
  again: { x: 440, y: 560, w: 400, h: 62, label: '✈  TERBANG LAGI' },
};

// Project a world point into screen space. Returns null behind the camera.
export function project(state, wx, wAlt, wz) {
  const dx = wx - state.x, dz = wz - state.z;
  const h = state.headingDeg * Math.PI / 180;
  const forward = dx * Math.sin(h) + dz * Math.cos(h);
  const right = dx * Math.cos(h) - dz * Math.sin(h);
  if (forward < 18) return null;
  const scale = VIEW.focal / forward;
  return {
    x: 640 + right * scale,
    y: VIEW.horizon + state.pitchDeg * 4.2 + (state.alt - wAlt) * scale,
    scale, forward, right,
  };
}

function drawSky(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, -80, 0, VIEW.horizon + 60);
  grad.addColorStop(0, '#1d1445');
  grad.addColorStop(0.34, '#4a2568');
  grad.addColorStop(0.58, '#a83e63');
  grad.addColorStop(0.8, '#e8703c');
  grad.addColorStop(1, '#ffc65c');
  ctx.fillStyle = grad;
  ctx.fillRect(-260, -260, VIEW.w + 520, VIEW.horizon + 320);

  // Early stars up high.
  const rng = seededRandom(712367);
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  for (let i = 0; i < 90; i++) {
    const x = rng() * VIEW.w, y = rng() * 190, r = rng() * 1.6 + 0.4;
    ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The sun, low over the strait, drifting with heading so turns feel real.
  const sunX = 880 - state.headingDeg * 1.15;
  const sunY = VIEW.horizon - 74 + state.pitchDeg * 4.2;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
  glow.addColorStop(0, 'rgba(255,226,150,0.95)');
  glow.addColorStop(0.25, 'rgba(255,170,80,0.5)');
  glow.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 320, sunY - 320, 640, 640);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath(); ctx.arc(sunX, sunY, 36, 0, Math.PI * 2); ctx.fill();
  state._sunX = sunX;

  // Layered sunset clouds, parallaxed by heading.
  const cloudRng = seededRandom(99173);
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 9; i++) {
      const baseX = cloudRng() * 1700 - 210;
      const y = 70 + layer * 74 + cloudRng() * 44;
      const w = 150 + cloudRng() * 260;
      const x = baseX - state.headingDeg * (1.6 + layer * 1.3) + Math.sin(t * 0.05 + i) * 6;
      const shade = ['rgba(58,32,96,0.55)', 'rgba(122,52,102,0.5)', 'rgba(214,104,84,0.45)'][layer];
      ctx.fillStyle = shade;
      for (let puff = 0; puff < 5; puff++) {
        const px = x + (puff - 2) * w * 0.19;
        const py = y + Math.sin(puff * 1.7 + i) * 7;
        ctx.beginPath();
        ctx.ellipse(px, py, w * (0.24 - Math.abs(puff - 2) * 0.035), 15 + layer * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,190,110,0.35)';
      ctx.beginPath(); ctx.ellipse(x, y + 13 + layer * 4, w * 0.42, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // A skein of birds heading home.
  ctx.strokeStyle = 'rgba(30,18,54,0.85)';
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = ((t * 26 + i * 64) % 1500) - 110;
    const by = 150 + (i % 3) * 26 + Math.sin(t * 2 + i) * 5;
    const flap = Math.sin(t * 9 + i * 1.3) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 13, by - flap);
    ctx.stroke();
  }
}

function drawSea(ctx, state, t) {
  const horizonY = VIEW.horizon + state.pitchDeg * 4.2;
  const grad = ctx.createLinearGradient(0, horizonY, 0, 800);
  grad.addColorStop(0, '#c95f43');
  grad.addColorStop(0.16, '#7c3f63');
  grad.addColorStop(0.45, '#33356e');
  grad.addColorStop(1, '#171c44');
  ctx.fillStyle = grad;
  ctx.fillRect(-320, horizonY, VIEW.w + 640, 820 - horizonY);

  // Sun glitter path on the water.
  const sunX = state._sunX ?? 880;
  const rng = seededRandom(4451);
  for (let i = 0; i < 150; i++) {
    const depth = rng();
    const y = horizonY + 6 + depth * depth * 300;
    const spread = 26 + depth * 260;
    const x = sunX + (rng() - 0.5) * spread * 2 + Math.sin(t * 2.2 + i * 1.7) * 5;
    const len = 6 + depth * 30 * rng();
    ctx.strokeStyle = `rgba(255,${190 + Math.floor(rng() * 50)},110,${0.16 + depth * 0.5})`;
    ctx.lineWidth = 1 + depth * 2.4;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  // General wave sparkle.
  ctx.strokeStyle = 'rgba(170,200,255,0.20)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 70; i++) {
    const depth = rng();
    const y = horizonY + 14 + depth * depth * 310;
    const x = rng() * VIEW.w;
    const len = 10 + depth * 34;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
}

function drawIsland(ctx, state, isl, t) {
  const base = project(state, isl.x, 0, isl.z);
  if (!base || base.forward > 9500) return;
  const w = isl.r * 1.72 * base.scale;
  if (w < 14 || base.x < -w || base.x > VIEW.w + w) return;
  const peakY = base.y - isl.peak * base.scale;
  const haze = Math.min(0.72, base.forward / 9000);

  // Body: layered ridges, warm rim on the sun side.
  const body = ctx.createLinearGradient(0, peakY, 0, base.y);
  body.addColorStop(0, isl.volcano ? '#5a3a63' : '#2e6b57');
  body.addColorStop(0.55, isl.volcano ? '#3d2c55' : '#1f4d46');
  body.addColorStop(1, '#14283f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(base.x - w / 2, base.y);
  const rng = seededRandom(Math.floor(isl.x + isl.z));
  const ridge = [];
  for (let i = 0; i <= 10; i++) {
    const fx = i / 10;
    const bump = Math.pow(Math.sin(fx * Math.PI), 0.72) * (0.78 + rng() * 0.34);
    ridge.push([base.x - w / 2 + fx * w, base.y - (base.y - peakY) * bump]);
  }
  ridge.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(base.x + w / 2, base.y);
  ctx.closePath(); ctx.fill();

  // Sunset rim light along the ridge.
  ctx.strokeStyle = `rgba(255,170,90,${0.75 - haze * 0.5})`;
  ctx.lineWidth = Math.max(1.4, base.scale * 3.2);
  ctx.beginPath();
  ridge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Sandy shore.
  ctx.fillStyle = 'rgba(255,205,140,0.8)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 2, w / 2, Math.max(2, base.scale * 9), 0, 0, Math.PI);
  ctx.fill();

  if (isl.volcano && w > 90) {
    // Crater glow + drifting smoke.
    ctx.fillStyle = '#ff7a3c';
    ctx.beginPath(); ctx.ellipse(base.x, peakY + (base.y - peakY) * 0.1, w * 0.045, Math.max(2, base.scale * 5), 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const puffT = (t * 0.14 + i / 5) % 1;
      ctx.fillStyle = `rgba(230,205,220,${0.34 * (1 - puffT)})`;
      ctx.beginPath();
      ctx.ellipse(base.x + puffT * w * 0.22, peakY - puffT * 90 * base.scale * 2.2,
        (10 + puffT * 42) * base.scale * 1.6, (7 + puffT * 22) * base.scale * 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (w > 150) {
    // Palm trees: curved trunks with frond stars.
    const palmRng = seededRandom(Math.floor(isl.z * 3 + 17));
    ctx.strokeStyle = '#123528'; ctx.lineCap = 'round';
    for (let i = 0; i < isl.palms; i++) {
      const fx = 0.14 + palmRng() * 0.72;
      const px = base.x - w / 2 + fx * w;
      const groundY = base.y - (base.y - peakY) * Math.sin(fx * Math.PI) * 0.55 - 2;
      const ph = (16 + palmRng() * 15) * base.scale * 1.15;
      if (ph < 5) continue;
      ctx.lineWidth = Math.max(1.2, base.scale * 2.2);
      ctx.beginPath();
      ctx.moveTo(px, groundY);
      ctx.quadraticCurveTo(px + ph * 0.16, groundY - ph * 0.6, px + ph * 0.34, groundY - ph);
      ctx.stroke();
      ctx.strokeStyle = '#1d6b4a';
      for (let f = 0; f < 6; f++) {
        const a = -Math.PI * (0.08 + f * 0.17);
        ctx.beginPath();
        ctx.moveTo(px + ph * 0.34, groundY - ph);
        ctx.quadraticCurveTo(
          px + ph * 0.34 + Math.cos(a) * ph * 0.4, groundY - ph + Math.sin(a) * ph * 0.4 - ph * 0.12,
          px + ph * 0.34 + Math.cos(a) * ph * 0.62, groundY - ph + Math.sin(a) * ph * 0.55 + ph * 0.16);
        ctx.stroke();
      }
      ctx.strokeStyle = '#123528';
    }
  }

  if (isl.village && w > 170) {
    // Village houses with lit windows at dusk.
    const vRng = seededRandom(Math.floor(isl.x * 7 + isl.z));
    for (let i = 0; i < 16; i++) {
      const fx = 0.2 + vRng() * 0.6;
      const hx = base.x - w / 2 + fx * w;
      const hy = base.y - (base.y - peakY) * Math.sin(fx * Math.PI) * (0.16 + vRng() * 0.2);
      const hw = Math.max(5, base.scale * (11 + vRng() * 9));
      const hh = hw * 0.72;
      ctx.fillStyle = '#2a1e3e';
      ctx.fillRect(hx - hw / 2, hy - hh, hw, hh);
      ctx.fillStyle = '#59331f';
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.62, hy - hh); ctx.lineTo(hx, hy - hh * 1.65); ctx.lineTo(hx + hw * 0.62, hy - hh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = vRng() > 0.25 ? '#ffd76a' : '#8a6a3a';
      ctx.fillRect(hx - hw * 0.16, hy - hh * 0.62, hw * 0.32, hh * 0.36);
    }
  }

  if (isl.lighthouse && w > 120) {
    const lx = base.x + w * 0.24;
    const ly = base.y - (base.y - peakY) * 0.34;
    const lh = base.scale * 95;
    for (let band = 0; band < 4; band++) {
      ctx.fillStyle = band % 2 ? '#e8e2d4' : '#c23b2e';
      const bw = base.scale * (15 - band * 1.8);
      ctx.fillRect(lx - bw / 2, ly - (band + 1) * lh / 4, bw, lh / 4);
    }
    ctx.fillStyle = '#2a1e3e';
    ctx.fillRect(lx - base.scale * 8, ly - lh - base.scale * 9, base.scale * 16, base.scale * 10);
    const beamA = t * 0.55;
    const beamGrad = ctx.createLinearGradient(lx, ly - lh, lx + Math.cos(beamA) * 330, ly - lh + Math.sin(beamA) * 60);
    beamGrad.addColorStop(0, 'rgba(255,240,170,0.55)');
    beamGrad.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(lx, ly - lh);
    ctx.lineTo(lx + Math.cos(beamA) * 330, ly - lh + Math.sin(beamA) * 60 - 26);
    ctx.lineTo(lx + Math.cos(beamA) * 330, ly - lh + Math.sin(beamA) * 60 + 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(lx, ly - lh - base.scale * 4, Math.max(2.5, base.scale * 5), 0, Math.PI * 2); ctx.fill();
  }

  // Distance haze wash.
  if (haze > 0.08) {
    ctx.fillStyle = `rgba(232,130,92,${haze * 0.34})`;
    ctx.beginPath();
    ctx.moveTo(base.x - w / 2, base.y);
    ridge.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(base.x + w / 2, base.y);
    ctx.closePath(); ctx.fill();
  }
}

function drawRunway(ctx, state, t) {
  const corners = [
    project(state, RUNWAY.x - RUNWAY.halfWidth, RUNWAY.elevation, RUNWAY.zNear),
    project(state, RUNWAY.x + RUNWAY.halfWidth, RUNWAY.elevation, RUNWAY.zNear),
    project(state, RUNWAY.x + RUNWAY.halfWidth, RUNWAY.elevation, RUNWAY.zFar),
    project(state, RUNWAY.x - RUNWAY.halfWidth, RUNWAY.elevation, RUNWAY.zFar),
  ];
  if (corners.some((c) => !c)) return;
  // Apron grass then asphalt.
  const apron = [
    project(state, RUNWAY.x - 64, RUNWAY.elevation - 2, RUNWAY.zNear - 70),
    project(state, RUNWAY.x + 64, RUNWAY.elevation - 2, RUNWAY.zNear - 70),
    project(state, RUNWAY.x + 64, RUNWAY.elevation - 2, RUNWAY.zFar + 70),
    project(state, RUNWAY.x - 64, RUNWAY.elevation - 2, RUNWAY.zFar + 70),
  ];
  if (apron.every(Boolean)) {
    ctx.fillStyle = '#1e5c44';
    ctx.beginPath();
    apron.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#33333f';
  ctx.beginPath();
  corners.forEach((c, i) => (i === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(corners[0].x, corners[0].y); ctx.lineTo(corners[3].x, corners[3].y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(corners[1].x, corners[1].y); ctx.lineTo(corners[2].x, corners[2].y); ctx.stroke();

  // Threshold bars + centreline dashes.
  ctx.fillStyle = '#f4ecd8';
  for (let i = -2; i <= 2; i++) {
    const a = project(state, RUNWAY.x + i * 11 - 3, RUNWAY.elevation, RUNWAY.zNear + 26);
    const b = project(state, RUNWAY.x + i * 11 + 3, RUNWAY.elevation, RUNWAY.zNear + 26);
    const c = project(state, RUNWAY.x + i * 11 + 3, RUNWAY.elevation, RUNWAY.zNear + 96);
    const d = project(state, RUNWAY.x + i * 11 - 3, RUNWAY.elevation, RUNWAY.zNear + 96);
    if (a && b && c && d) {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
  }
  for (let z = RUNWAY.zNear + 170; z < RUNWAY.zFar - 60; z += 115) {
    const a = project(state, RUNWAY.x - 2.2, RUNWAY.elevation, z);
    const b = project(state, RUNWAY.x + 2.2, RUNWAY.elevation, z);
    const c = project(state, RUNWAY.x + 2.2, RUNWAY.elevation, z + 58);
    const d = project(state, RUNWAY.x - 2.2, RUNWAY.elevation, z + 58);
    if (a && b && c && d) {
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Runway number.
  const num = project(state, RUNWAY.x, RUNWAY.elevation, RUNWAY.zNear + 165);
  if (num && num.scale > 0.14) {
    ctx.fillStyle = '#f4ecd8';
    ctx.font = `900 ${Math.round(46 * num.scale)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', num.x, num.y);
  }
  // Edge + approach lights, blinking in sequence toward the threshold.
  for (let z = RUNWAY.zNear - 260; z <= RUNWAY.zFar; z += 105) {
    for (const side of [-1, 1]) {
      const p = project(state, RUNWAY.x + side * (RUNWAY.halfWidth + 7), RUNWAY.elevation + 2, z);
      if (!p) continue;
      const chase = z < RUNWAY.zNear ? (Math.floor(t * 5 - (RUNWAY.zNear - z) / 105) % 5 === 0) : true;
      ctx.fillStyle = z < RUNWAY.zNear ? (chase ? '#ffffff' : 'rgba(255,255,255,0.35)') : '#ffd76a';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.scale * 4.4), 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI lights beside the threshold: two white, two red when on the glide path.
  for (let i = 0; i < 4; i++) {
    const p = project(state, RUNWAY.x - RUNWAY.halfWidth - 22 - i * 9, RUNWAY.elevation + 3, RUNWAY.zNear + 150);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5040';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, p.scale * 5), 0, Math.PI * 2); ctx.fill();
  }
}

function drawRing(ctx, state, ring, index, t) {
  const c = project(state, ring.x, ring.alt, ring.z);
  if (!c || c.forward > 7000) return;
  const r = ring.r * c.scale;
  if (r < 5) return;
  const isNext = index === state.ringIndex;
  const done = index < state.ringIndex;
  const pulse = isNext ? 1 + Math.sin(t * 4) * 0.045 : 1;
  const rr = r * pulse;
  ctx.save();
  ctx.translate(c.x, c.y);
  // Glow halo.
  const glow = ctx.createRadialGradient(0, 0, rr * 0.72, 0, 0, rr * 1.32);
  const glowColour = done ? 'rgba(142,242,200,' : isNext ? 'rgba(255,200,80,' : 'rgba(190,170,255,';
  glow.addColorStop(0, glowColour + '0)');
  glow.addColorStop(0.78, glowColour + (isNext ? '0.4)' : '0.16)'));
  glow.addColorStop(1, glowColour + '0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, rr * 1.32, 0, Math.PI * 2); ctx.fill();
  // Double ring band with segment lights.
  ctx.strokeStyle = done ? 'rgba(142,242,200,0.5)' : isNext ? '#ffd76a' : 'rgba(205,190,255,0.75)';
  ctx.lineWidth = Math.max(2.4, rr * 0.085);
  ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = done ? 'rgba(142,242,200,0.3)' : isNext ? '#fff3c4' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1.2, rr * 0.032);
  ctx.beginPath(); ctx.arc(0, 0, rr * 0.88, 0, Math.PI * 2); ctx.stroke();
  const bulbs = 14;
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * Math.PI * 2 + t * (isNext ? 0.7 : 0.15);
    ctx.fillStyle = isNext && i % 2 === 0 ? '#ffffff' : done ? '#8ef2c8' : '#ffd76a';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, Math.max(1.8, rr * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  // Number badge on top.
  if (rr > 26) {
    ctx.fillStyle = isNext ? '#ffd76a' : 'rgba(30,22,60,0.85)';
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -rr, Math.max(13, rr * 0.2), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isNext ? '#40260a' : '#e8dcff';
    ctx.font = `900 ${Math.round(Math.max(15, rr * 0.24))}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), 0, -rr + 1);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
}

// The mail plane from behind-above: wings, tail, canopy, spinning prop, nav lights.
function drawPlane(ctx, state, t, offsetX = 0) {
  const cx = 640 + offsetX + (state.shake ? (Math.random() - 0.5) * state.shake : 0);
  const cy = 512 - state.pitchDeg * 2.6 + Math.sin(t * 2.1) * 3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.bankDeg * Math.PI / 180 * 0.92);
  const s = 1.06;

  // Exhaust puffs trailing from the cowl.
  for (let i = 0; i < 6; i++) {
    const pt = (t * 1.6 + i / 6) % 1;
    ctx.fillStyle = `rgba(240,225,235,${0.2 * (1 - pt)})`;
    ctx.beginPath();
    ctx.ellipse(26 * s + pt * 30, 34 * s + pt * 66, (7 + pt * 20) * s, (5 + pt * 13) * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Propeller blur disc at the far end of the fuselage + two blade ghosts.
  ctx.save();
  ctx.translate(0, -104 * s);
  ctx.fillStyle = 'rgba(40,30,60,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 0, 88 * s, 30 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,160,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, 0, 88 * s, 30 * s, 0, 0, Math.PI * 2); ctx.stroke();
  for (let b = 0; b < 2; b++) {
    const a = state.propAngle + b * Math.PI;
    ctx.strokeStyle = 'rgba(30,22,48,0.65)'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 84 * s, Math.sin(a) * 28 * s);
    ctx.stroke();
  }
  ctx.restore();

  // Main wing with sunset-lit top surface and painted tips.
  const wingGrad = ctx.createLinearGradient(-260 * s, 0, 260 * s, 0);
  wingGrad.addColorStop(0, '#8c3b54');
  wingGrad.addColorStop(0.5, '#e8e0cc');
  wingGrad.addColorStop(1, '#8c3b54');
  ctx.fillStyle = wingGrad;
  ctx.strokeStyle = '#3a2440'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-258 * s, 6 * s);
  ctx.quadraticCurveTo(-150 * s, -26 * s, -34 * s, -30 * s);
  ctx.lineTo(34 * s, -30 * s);
  ctx.quadraticCurveTo(150 * s, -26 * s, 258 * s, 6 * s);
  ctx.quadraticCurveTo(150 * s, 22 * s, 40 * s, 20 * s);
  ctx.lineTo(-40 * s, 20 * s);
  ctx.quadraticCurveTo(-150 * s, 22 * s, -258 * s, 6 * s);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Wing stripes + aileron lines.
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath(); ctx.ellipse(-222 * s, 2 * s, 34 * s, 13 * s, 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(222 * s, 2 * s, 34 * s, 13 * s, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(58,36,64,0.55)'; ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 92 * s, -20 * s); ctx.lineTo(side * 92 * s, 16 * s);
    ctx.moveTo(side * 168 * s, -13 * s); ctx.lineTo(side * 168 * s, 13 * s);
    ctx.stroke();
  }
  // Flaps visibly droop.
  if (state.flaps) {
    ctx.fillStyle = '#b8a888';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 44 * s, 18 * s); ctx.lineTo(side * 118 * s, 15 * s);
      ctx.lineTo(side * 118 * s, 32 * s); ctx.lineTo(side * 44 * s, 34 * s);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  // Fuselage tapering away from the camera.
  const fusGrad = ctx.createLinearGradient(-46 * s, 0, 46 * s, 0);
  fusGrad.addColorStop(0, '#9c4a5e');
  fusGrad.addColorStop(0.42, '#f2e8d2');
  fusGrad.addColorStop(0.62, '#ffe9c4');
  fusGrad.addColorStop(1, '#9c4a5e');
  ctx.fillStyle = fusGrad;
  ctx.beginPath();
  ctx.moveTo(-17 * s, -108 * s);
  ctx.quadraticCurveTo(-40 * s, -60 * s, -44 * s, -6 * s);
  ctx.quadraticCurveTo(-46 * s, 52 * s, -30 * s, 104 * s);
  ctx.quadraticCurveTo(0, 122 * s, 30 * s, 104 * s);
  ctx.quadraticCurveTo(46 * s, 52 * s, 44 * s, -6 * s);
  ctx.quadraticCurveTo(40 * s, -60 * s, 17 * s, -108 * s);
  ctx.quadraticCurveTo(0, -118 * s, -17 * s, -108 * s);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Cheatline stripe.
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.moveTo(-44 * s, 26 * s); ctx.quadraticCurveTo(0, 40 * s, 44 * s, 26 * s);
  ctx.lineTo(42 * s, 44 * s); ctx.quadraticCurveTo(0, 58 * s, -42 * s, 44 * s);
  ctx.closePath(); ctx.fill();

  // Canopy glass with the pilot's silhouette and a sunset glint.
  const glass = ctx.createLinearGradient(-26 * s, -84 * s, 26 * s, -18 * s);
  glass.addColorStop(0, '#2c4a7c');
  glass.addColorStop(0.55, '#7fb2d9');
  glass.addColorStop(1, '#ffb37a');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-25 * s, -20 * s);
  ctx.quadraticCurveTo(-28 * s, -76 * s, 0, -88 * s);
  ctx.quadraticCurveTo(28 * s, -76 * s, 25 * s, -20 * s);
  ctx.quadraticCurveTo(0, -8 * s, -25 * s, -20 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a2440'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = 'rgba(24,16,44,0.85)';
  ctx.beginPath(); ctx.arc(0, -44 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -24 * s, 15 * s, 10 * s, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-16 * s, -78 * s); ctx.quadraticCurveTo(-20 * s, -48 * s, -14 * s, -28 * s); ctx.stroke();

  // Mail sacks strapped behind the canopy, marked POS.
  ctx.fillStyle = '#a97c46';
  ctx.strokeStyle = '#5e3f1e'; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 30 * s, 66 * s, 17 * s, 22 * s, side * 0.18, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#fff3d6';
  ctx.font = `900 ${Math.round(15 * s)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('POS', 0, 86 * s);

  // Tailplane + fin with a sun emblem.
  ctx.fillStyle = '#e8e0cc';
  ctx.beginPath();
  ctx.moveTo(-104 * s, 104 * s);
  ctx.quadraticCurveTo(-50 * s, 88 * s, -16 * s, 90 * s);
  ctx.lineTo(16 * s, 90 * s);
  ctx.quadraticCurveTo(50 * s, 88 * s, 104 * s, 104 * s);
  ctx.quadraticCurveTo(50 * s, 116 * s, 0, 114 * s);
  ctx.quadraticCurveTo(-50 * s, 116 * s, -104 * s, 104 * s);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c23b2e';
  ctx.beginPath();
  ctx.moveTo(-7 * s, 112 * s);
  ctx.quadraticCurveTo(-9 * s, 62 * s, 0, 44 * s);
  ctx.quadraticCurveTo(9 * s, 62 * s, 7 * s, 112 * s);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, 76 * s, 6 * s, 0, Math.PI * 2); ctx.fill();

  // Landing gear legs and wheels.
  if (state.gearDown) {
    ctx.strokeStyle = '#2c2438'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 34 * s, 34 * s); ctx.lineTo(side * 58 * s, 84 * s); ctx.stroke();
      ctx.fillStyle = '#1c1826';
      ctx.beginPath(); ctx.ellipse(side * 60 * s, 94 * s, 11 * s, 16 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9c2ae';
      ctx.beginPath(); ctx.arc(side * 60 * s, 94 * s, 4.5 * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, 108 * s); ctx.lineTo(0, 132 * s); ctx.stroke();
    ctx.fillStyle = '#1c1826';
    ctx.beginPath(); ctx.ellipse(0, 138 * s, 7 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Navigation lights: red left, green right, strobing tail.
  const blink = Math.floor(t * 1.6) % 2 === 0;
  ctx.fillStyle = '#ff4030';
  ctx.beginPath(); ctx.arc(-258 * s, 6 * s, blink ? 6 : 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#35e08a';
  ctx.beginPath(); ctx.arc(258 * s, 6 * s, blink ? 4 : 6, 0, Math.PI * 2); ctx.fill();
  if (Math.floor(t * 2.4) % 3 === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 118 * s, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.colour;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.life * 4);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,14,46,0.88)';
  ctx.strokeStyle = 'rgba(255,200,110,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.stroke();
}

function drawButton(ctx, btn, active, t) {
  const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
  if (active) { grad.addColorStop(0, '#ffc65c'); grad.addColorStop(1, '#e8703c'); }
  else { grad.addColorStop(0, 'rgba(70,52,120,0.92)'); grad.addColorStop(1, 'rgba(42,30,84,0.92)'); }
  ctx.fillStyle = grad;
  ctx.strokeStyle = active ? '#fff3c4' : 'rgba(205,188,245,0.6)';
  ctx.lineWidth = active ? 2.6 : 1.6;
  ctx.beginPath(); ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = active ? '#3a1e08' : '#f0e6ff';
  ctx.font = `900 ${btn.h > 58 ? 27 : 22}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawTitle(ctx, state, t) {
  panelBox(ctx, 56, 64, 562, 668);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('✉  KANTOR POS UDARA NUSANTARA  ✉', 96, 118);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 63px Georgia, serif';
  ctx.fillText('Senja di Atas', 94, 184);
  ctx.fillStyle = '#ffb347';
  ctx.fillText('Selat', 94, 250);
  ctx.fillStyle = '#e8dcff';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Antar paket pos melewati 6 ring bercahaya', 96, 292);
  ctx.fillText('di antara pulau-pulau, lalu mendarat sebelum gelap.', 96, 320);

  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#cdbcf5';
  const lines = [
    '↑ ↓  hidung naik / turun      ← → atau A D  belok',
    'W / S  gas naik / turun       tahan mouse  kemudi',
    'Space  boost      F  flaps      G  roda pendarat',
    'P jeda   H bantuan   M suara   R ulang',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 96, 348 + i * 26));

  ctx.fillStyle = '#ffd76a';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('PILIH CUACA SENJA INI:', 96, 458);
  for (const btn of BUTTONS.difficulty) drawButton(ctx, btn, state.difficultyKey === btn.key, t);
  drawButton(ctx, BUTTONS.start, true, t);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a99ad0';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Jaga kecepatan di atas stall, hemat bensin, dan sentuh runway', 96, 646);
  ctx.fillText('dengan roda turun, pelan, dan hidung lurus. Selamat terbang!', 96, 670);
  if (state.bestScore > 0) {
    ctx.fillStyle = '#8ef2c8';
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText(`Skor terbaikmu: ${state.bestScore.toLocaleString('en-US')}`, 96, 704);
  }
}

function drawEndScreen(ctx, state, t) {
  const win = state.mode === 'win';
  ctx.fillStyle = win ? 'rgba(30,18,8,0.34)' : 'rgba(10,6,26,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panelBox(ctx, 330, 128, 620, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#ffd76a' : '#ff9a8a';
  ctx.font = '900 52px Georgia, serif';
  ctx.fillText(win ? 'Paket Terkirim!' : 'Penerbangan Berakhir', 640, 212);
  if (win) {
    ctx.font = '52px Georgia, serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('★'.repeat(state.stars) + '☆'.repeat(3 - state.stars), 640, 278);
    ctx.fillStyle = '#e8dcff';
    ctx.font = 'italic 23px Georgia, serif';
    ctx.fillText(state.landingGrade, 640, 322);
  } else {
    ctx.fillStyle = '#e8dcff';
    ctx.font = '22px Georgia, serif';
    const words = state.lossReason.split(' ');
    let line = '', y = 282;
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 44) { ctx.fillText(line.trim(), 640, y); y += 32; line = ''; }
      line += ' ' + word;
    }
    if (line.trim()) ctx.fillText(line.trim(), 640, y);
  }
  const rows = [
    ['Ring dilewati', `${state.ringsDone} / ${RINGS.length}`],
    ['Waktu terbang', formatTime(state.time)],
    ['Sisa bensin', `${Math.max(0, Math.round(state.fuel))}`],
    ['Cuaca', state.diff.label],
    ['SKOR AKHIR', state.score.toLocaleString('en-US')],
  ];
  ctx.font = '21px Georgia, serif';
  rows.forEach(([label, value], i) => {
    const y = 378 + i * 34;
    ctx.fillStyle = '#cdbcf5'; ctx.textAlign = 'left'; ctx.fillText(label, 440, y);
    ctx.fillStyle = i === rows.length - 1 ? '#ffd76a' : '#fff6e0';
    ctx.font = i === rows.length - 1 ? '900 26px Georgia, serif' : '21px Georgia, serif';
    ctx.textAlign = 'right'; ctx.fillText(value, 840, y);
    ctx.font = '21px Georgia, serif';
  });
  drawButton(ctx, BUTTONS.again, true, t);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = 'rgba(10,6,26,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panelBox(ctx, 300, 96, 680, 560);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 40px Georgia, serif';
  ctx.fillText(state.mode === 'paused' ? 'Jeda — Pesawat Menunggu' : 'Cara Terbang', 640, 168);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8dcff';
  ctx.font = '21px Georgia, serif';
  const lines = [
    'Misi: lewati 6 ring bercahaya berurutan, lalu',
    'mendarat di runway Pulau Senja (arah 000°).',
    '',
    '↑ / ↓        hidung naik / turun',
    '← → / A D    miring dan belok',
    'W / S        gas (Shift / Ctrl juga bisa)',
    'Tahan mouse  kemudi ke arah penunjuk',
    'Roda mouse   gas naik / turun',
    'Space boost   F flaps   G roda pendarat',
    'P jeda   H bantuan   M suara   R ulang',
    '',
    'Di bawah 56 kt pesawat stall: hidung jatuh.',
    'Mendarat: roda turun, di bawah 108 kt, turun',
    'pelan, hidung lurus. Mendarat lebih awal',
    'mengisi bensin tapi memotong waktu.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 380, 220 + i * 30));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8ef2c8';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('Tekan P atau H untuk kembali terbang', 640, 624);
}

// One full frame. t is a display clock (seconds) for animation only.
export function drawScene(ctx, state, t) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  // The horizon tilts against the bank, so a turn reads in the whole world.
  ctx.translate(640, 430);
  ctx.rotate(-state.bankDeg * Math.PI / 180 * 0.42);
  ctx.translate(-640, -430);
  drawSky(ctx, state, t);
  drawSea(ctx, state, t);
  const sorted = [...ISLANDS]
    .map((isl) => ({ isl, fwd: project(state, isl.x, 0, isl.z)?.forward ?? -1 }))
    .filter((e) => e.fwd > 0)
    .sort((a, b) => b.fwd - a.fwd);
  for (const { isl } of sorted) drawIsland(ctx, state, isl, t);
  drawRunway(ctx, state, t);
  const ringsByDepth = RINGS
    .map((ring, i) => ({ ring, i, fwd: project(state, ring.x, ring.alt, ring.z)?.forward ?? -1 }))
    .filter((e) => e.fwd > 0)
    .sort((a, b) => b.fwd - a.fwd);
  for (const { ring, i } of ringsByDepth) drawRing(ctx, state, ring, i, t);
  ctx.restore();

  drawParticles(ctx, state);
  drawPlane(ctx, state, t, state.mode === 'title' ? 300 : 0);

  if (state.mode === 'title') {
    drawTitle(ctx, state, t);
    return;
  }
  drawTopHud(ctx, state);
  if (state.mode === 'flying' || state.mode === 'paused' || state.mode === 'help') drawObjective(ctx, state);
  drawMinimap(ctx, state);
  drawInstrumentPanel(ctx, state);
  if (state.mode === 'win' || state.mode === 'loss') drawEndScreen(ctx, state, t);
  if (state.mode === 'paused' || state.mode === 'help') drawHelp(ctx, state);
}
