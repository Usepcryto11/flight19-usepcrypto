// hud.js — top flight-data chips, objective banner, minimap and the lit
// instrument panel: airspeed, altimeter, compass and fuel gauges with needles.

import { ISLANDS, RINGS, RUNWAY, bearingTo, headingDifference } from './world.js';

const INK = '#fff6e0';
const PANEL = 'rgba(18,14,38,0.82)';

function chip(ctx, x, y, w, label, value, accent = '#ffd76a') {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,215,106,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, 52, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#cdbcf5';
  ctx.font = '700 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 19);
  ctx.fillStyle = accent;
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText(value, x + w / 2, y + 45);
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawTopHud(ctx, state) {
  const altFt = Math.round(state.alt * 3.28084);
  chip(ctx, 18, 14, 148, 'ALTITUDE', `${altFt.toLocaleString('en-US')} ft`);
  chip(ctx, 176, 14, 138, 'SPEED', `${Math.round(state.speedKt)} kt`);
  chip(ctx, 324, 14, 138, 'HEADING', `${String(Math.round(state.headingDeg) % 360).padStart(3, '0')}°`);
  chip(ctx, 472, 14, 150, 'SCORE', state.score.toLocaleString('en-US'));
  chip(ctx, 632, 14, 128, 'RINGS', `${state.ringsDone} / ${RINGS.length}`, '#8ef2c8');
  chip(ctx, 770, 14, 128, 'TIME', formatTime(state.timeLeft), state.timeLeft < 30 ? '#ff8a7a' : '#ffd76a');

  // Fuel bar chip.
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,215,106,0.55)';
  ctx.beginPath(); ctx.roundRect(908, 14, 150, 52, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#cdbcf5'; ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('FUEL', 983, 33);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(922, 41, 122, 13, 6); ctx.fill();
  const frac = Math.max(0, Math.min(1, state.fuel / state.diff.fuel));
  ctx.fillStyle = frac < 0.22 ? '#ff6b57' : '#ffb347';
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(922, 41, 122 * frac, 13, 6); ctx.fill(); }
}

export function drawObjective(ctx, state) {
  const ring = RINGS[state.ringIndex];
  let text, arrowDeg = 0;
  if (ring) {
    const dist = Math.round(Math.hypot(ring.x - state.x, ring.z - state.z));
    arrowDeg = headingDifference(bearingTo(state, ring.x, ring.z), state.headingDeg);
    text = `RING ${state.ringIndex + 1} • ${ring.label} • ${dist} m`;
  } else {
    const dist = Math.round(Math.hypot(RUNWAY.x - state.x, (RUNWAY.zNear + 350) - state.z));
    arrowDeg = headingDifference(bearingTo(state, RUNWAY.x, RUNWAY.zNear + 350), state.headingDeg);
    text = `MENDARAT DI RUNWAY PULAU SENJA • ${dist} m • roda ${state.gearDown ? 'TURUN ✓' : 'NAIK — tekan G!'}`;
  }
  ctx.font = '700 19px Georgia, serif';
  const w = ctx.measureText(text).width + 86;
  const x = 640 - w / 2;
  ctx.fillStyle = 'rgba(24,16,52,0.78)';
  ctx.strokeStyle = 'rgba(142,242,200,0.7)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, 76, w, 40, 20); ctx.fill(); ctx.stroke();
  // Direction arrow, rotated toward the target relative to the nose.
  ctx.save();
  ctx.translate(x + 30, 96);
  ctx.rotate(arrowDeg * Math.PI / 180);
  ctx.fillStyle = '#8ef2c8';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 3); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = INK; ctx.textAlign = 'left';
  ctx.fillText(text, x + 52, 103);

  if (state.banner) {
    ctx.font = '700 22px Georgia, serif';
    const bw = ctx.measureText(state.banner).width + 44;
    ctx.fillStyle = 'rgba(90,44,10,0.85)';
    ctx.strokeStyle = '#ffd76a';
    ctx.beginPath(); ctx.roundRect(640 - bw / 2, 126, bw, 42, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center';
    ctx.fillText(state.banner, 640, 154);
  }
  if (state.stalled) {
    ctx.fillStyle = Math.floor(state.time * 3) % 2 ? '#ff5040' : '#ffd0c8';
    ctx.font = '900 34px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ STALL — hidung turun, tambah gas! ⚠', 640, 205);
  }
}

export function drawMinimap(ctx, state) {
  const x = 1072, y = 76, w = 190, h = 196;
  ctx.fillStyle = 'rgba(14,26,54,0.78)';
  ctx.strokeStyle = 'rgba(140,200,255,0.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#bcd8ff'; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('PETA SELAT', x + 12, y + 20);
  ctx.fillText('U ↑', x + w - 34, y + 20);
  const mapX = (wx) => x + w / 2 + wx * 0.029;
  const mapY = (wz) => y + h - 11 - (wz + 500) * 0.0170;
  for (const isl of ISLANDS) {
    ctx.fillStyle = isl.runwayIsland ? '#7ed492' : 'rgba(94,180,140,0.75)';
    ctx.beginPath();
    ctx.ellipse(mapX(isl.x), mapY(isl.z), Math.max(3.5, isl.r * 0.015), Math.max(2.5, isl.r * 0.0095), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Runway strip.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(mapX(RUNWAY.x), mapY(RUNWAY.zNear)); ctx.lineTo(mapX(RUNWAY.x), mapY(RUNWAY.zFar)); ctx.stroke();
  RINGS.forEach((ring, i) => {
    ctx.strokeStyle = i < state.ringIndex ? 'rgba(142,242,200,0.45)' : i === state.ringIndex ? '#ffd76a' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = i === state.ringIndex ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), i === state.ringIndex ? 7 : 5, 0, Math.PI * 2); ctx.stroke();
  });
  // The plane.
  ctx.save();
  ctx.translate(mapX(state.x), mapY(state.z));
  ctx.rotate(state.headingDeg * Math.PI / 180);
  ctx.fillStyle = '#ffb347';
  ctx.strokeStyle = '#40260a'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function gauge(ctx, cx, cy, r, label, valueText, frac, ticks, dangerFrom = 2) {
  // Bezel and lit face.
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r);
  grad.addColorStop(0, '#3d3468'); grad.addColorStop(0.75, '#1d1838'); grad.addColorStop(1, '#0e0b20');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,170,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, Math.PI * 2); ctx.stroke();
  // Tick marks from -225° to 45° sweep.
  for (let i = 0; i <= ticks; i++) {
    const a = (-225 + (270 * i) / ticks) * Math.PI / 180;
    const danger = i / ticks >= dangerFrom;
    ctx.strokeStyle = danger ? '#ff6b57' : '#e8dcff';
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 11), cy + Math.sin(a) * (r - 11));
    ctx.lineTo(cx + Math.cos(a) * (r - 19), cy + Math.sin(a) * (r - 19));
    ctx.stroke();
  }
  // Needle.
  const na = (-225 + 270 * Math.max(0, Math.min(1, frac))) * Math.PI / 180;
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * 8, cy - Math.sin(na) * 8);
  ctx.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16));
  ctx.stroke();
  ctx.fillStyle = '#c9a45c';
  ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cdbcf5'; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r * 0.46);
  ctx.fillStyle = INK; ctx.font = '700 15px Georgia, serif';
  ctx.fillText(valueText, cx, cy + r * 0.76);
}

function compassGauge(ctx, cx, cy, r, headingDeg) {
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r);
  grad.addColorStop(0, '#3d3468'); grad.addColorStop(1, '#0e0b20');
  ctx.fillStyle = grad; ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const names = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    const a = (i * 45 - headingDeg - 90) * Math.PI / 180;
    ctx.fillStyle = i === 0 ? '#ffd76a' : '#e8dcff';
    ctx.font = i % 2 === 0 ? '900 16px Georgia, serif' : '700 11px Georgia, serif';
    ctx.fillText(names[i], cx + Math.cos(a) * (r - 17), cy + Math.sin(a) * (r - 17) + 5);
  }
  // Fixed lubber line at the top + little plane silhouette in the middle.
  ctx.fillStyle = '#ff8a5c';
  ctx.beginPath(); ctx.moveTo(cx, cy - r + 4); ctx.lineTo(cx - 6, cy - r + 16); ctx.lineTo(cx + 6, cy - r + 16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 15); ctx.lineTo(cx + 4, cy + 2); ctx.lineTo(cx + 17, cy + 8); ctx.lineTo(cx + 17, cy + 12);
  ctx.lineTo(cx + 4, cy + 9); ctx.lineTo(cx + 3, cy + 16); ctx.lineTo(cx - 3, cy + 16); ctx.lineTo(cx - 4, cy + 9);
  ctx.lineTo(cx - 17, cy + 12); ctx.lineTo(cx - 17, cy + 8); ctx.lineTo(cx - 4, cy + 2);
  ctx.closePath(); ctx.fill();
}

export function drawInstrumentPanel(ctx, state) {
  // Panel body with a warm rim light along the top edge.
  const grad = ctx.createLinearGradient(0, 662, 0, 800);
  grad.addColorStop(0, '#2b2350'); grad.addColorStop(0.12, '#1a1533'); grad.addColorStop(1, '#100c22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 662, 1280, 138);
  ctx.fillStyle = '#ffb347'; ctx.fillRect(0, 662, 1280, 3);
  ctx.fillStyle = 'rgba(255,179,71,0.18)'; ctx.fillRect(0, 665, 1280, 7);

  gauge(ctx, 150, 736, 56, 'SPEED kt', `${Math.round(state.speedKt)}`, state.speedKt / 190, 10, 0.86);
  gauge(ctx, 322, 736, 56, 'ALTITUDE ft', `${Math.round(state.alt * 3.28084).toLocaleString('en-US')}`,
    (state.alt * 3.28084) / 4000, 10);
  compassGauge(ctx, 494, 736, 56, state.headingDeg);
  gauge(ctx, 666, 736, 56, 'VERTIKAL', `${state.verticalMs >= 0 ? '+' : ''}${state.verticalMs.toFixed(1)}`,
    (state.verticalMs + 12) / 24, 8);
  gauge(ctx, 838, 736, 56, 'BENSIN', `${Math.max(0, Math.round(state.fuel))}`,
    state.fuel / state.diff.fuel, 8, 2);

  // Throttle lever.
  ctx.fillStyle = '#cdbcf5'; ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('GAS  W/S', 962, 692);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(954, 700, 16, 78, 8); ctx.fill();
  ctx.fillStyle = '#ffb347';
  const leverY = 778 - state.throttle * 70;
  ctx.beginPath(); ctx.roundRect(944, leverY - 9, 36, 18, 8); ctx.fill();
  ctx.fillStyle = '#40260a'; ctx.font = '900 11px Georgia, serif';
  ctx.fillText(`${Math.round(state.throttle * 100)}%`, 962, leverY + 4);

  // Gear / flaps / stall annunciator lights.
  const lights = [
    ['RODA G', state.gearDown, '#8ef2c8'],
    ['FLAPS F', state.flaps, '#8ef2c8'],
    ['BOOST', state.boost, '#ffd76a'],
    ['STALL', state.stalled, '#ff5040'],
  ];
  lights.forEach(([label, on, colour], i) => {
    const x = 1024 + (i % 2) * 112, y = 700 + Math.floor(i / 2) * 46;
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,0.10)';
    ctx.strokeStyle = on ? colour : 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(x, y, 100, 34, 8); ctx.fill();
    if (!on) ctx.stroke();
    ctx.fillStyle = on ? '#1a1533' : '#8d82b8';
    ctx.font = '900 14px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + 50, y + 22);
  });
  ctx.fillStyle = '#8d82b8'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('P jeda • H bantuan • M suara • R ulang', 1262, 792);
}
