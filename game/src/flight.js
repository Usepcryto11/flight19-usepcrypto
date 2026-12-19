// flight.js — flight model, mission rules, landing and crash judgement.
// Arcade-honest physics: throttle, pitch, bank, stall, flaps, gear, fuel and wind
// all push on each other, so a sortie is a chain of small decisions.

import { RINGS, RUNWAY, terrainHeightAt, onRunwayStrip, headingDifference } from './world.js';

export const DIFFICULTIES = {
  santai: { label: 'Santai', time: 330, fuel: 115, wind: 0.25, ringSlack: 98, scoreMul: 1 },
  normal: { label: 'Normal', time: 270, fuel: 100, wind: 0.6, ringSlack: 80, scoreMul: 1.5 },
  badai:  { label: 'Badai',  time: 225, fuel: 88,  wind: 1.25, ringSlack: 68, scoreMul: 2.2 },
};

export function createGame(difficultyKey = 'normal') {
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.normal;
  return {
    mode: 'title',               // title | flying | paused | help | win | loss
    difficultyKey, diff,
    time: 0,                     // seconds flown
    timeLeft: diff.time,
    x: 0, z: -350, alt: 340,     // metres
    headingDeg: 0, pitchDeg: 2, bankDeg: 0,
    speedKt: 104, throttle: 0.62, verticalMs: 0,
    fuel: diff.fuel, score: 0,
    ringIndex: 0, ringsDone: 0,
    gearDown: false, flaps: false, boost: false, stalled: false, onGround: false,
    banner: '', bannerUntil: 0, message: '',
    events: [],                  // 'ring' | 'win' | 'crash' | 'click' | 'warning'
    particles: [],
    lossReason: '', landingGrade: '', stars: 0,
    shake: 0, windPhase: 0, propAngle: 0,
    bestScore: 0,
  };
}

export function startFlight(state) {
  const fresh = createGame(state.difficultyKey);
  fresh.mode = 'flying';
  fresh.bestScore = state.bestScore || 0;
  fresh.banner = 'Terbang lewat ring bercahaya, lalu mendarat di Pulau Senja!';
  fresh.bannerUntil = 4.5;
  Object.assign(state, fresh);
  return state;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function fail(state, reason) {
  state.banner = '';
  state.mode = 'loss';
  state.lossReason = reason;
  state.events.push('crash');
  state.shake = 14;
}

function winFlight(state, smoothness) {
  const timeBonus = Math.round(state.timeLeft * 8);
  const fuelBonus = Math.round(state.fuel * 12);
  const landingBonus = smoothness > 0.8 ? 1500 : smoothness > 0.5 ? 900 : 400;
  state.landingGrade = smoothness > 0.8 ? 'Mendarat mulus seperti sutra' :
    smoothness > 0.5 ? 'Mendarat rapi, paket aman' : 'Mendarat kasar, tapi paket selamat';
  state.score += Math.round((timeBonus + fuelBonus + landingBonus) * state.diff.scoreMul);
  state.stars = state.score > 14000 ? 3 : state.score > 9000 ? 2 : 1;
  state.banner = '';
  state.mode = 'win';
  state.events.push('win');
  if (state.score > state.bestScore) state.bestScore = state.score;
}

function spawnSparkles(state, n, colour) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: 640 + (Math.random() - 0.5) * 520, y: 330 + (Math.random() - 0.5) * 320,
      vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 70,
      life: 1.1 + Math.random() * 0.7, colour,
    });
  }
}

// input: { keys:Set<string>, mouseDown, mouseX, mouseY } in canvas coordinates.
export function updateFlight(state, input, dt) {
  if (state.mode !== 'flying') return;
  dt = Math.min(dt, 0.05);
  state.time += dt;
  state.timeLeft -= dt;
  state.windPhase += dt;
  const keys = input.keys;
  const has = (...names) => names.some((n) => keys.has(n));

  // --- throttle ------------------------------------------------------------
  if (has('KeyW', 'ShiftLeft', 'ShiftRight')) state.throttle = clamp(state.throttle + dt * 0.55, 0, 1);
  if (has('KeyS', 'ControlLeft', 'ControlRight')) state.throttle = clamp(state.throttle - dt * 0.55, 0, 1);
  state.boost = has('Space') && state.fuel > 0;

  // --- pitch and bank (keyboard, or hold mouse and point where to go) ------
  let pitchTarget = 0, bankTarget = 0;
  if (has('ArrowUp')) pitchTarget += 13;
  if (has('ArrowDown')) pitchTarget -= 12;
  if (has('ArrowLeft', 'KeyA')) bankTarget -= 42;
  if (has('ArrowRight', 'KeyD')) bankTarget += 42;
  if (input.mouseDown && input.mouseY < 640) {
    bankTarget = clamp((input.mouseX - 640) / 9, -48, 48);
    pitchTarget = clamp((400 - input.mouseY) / 16, -17, 17);
  }
  const authority = clamp(state.speedKt / 95, 0.35, 1.15); // controls bite less when slow
  state.pitchDeg += (pitchTarget - state.pitchDeg) * Math.min(1, dt * 2.6 * authority);
  state.bankDeg += (bankTarget - state.bankDeg) * Math.min(1, dt * 3.1 * authority);

  // --- wind: gentle in Santai, a real shove in Badai ------------------------
  const gust = Math.sin(state.windPhase * 0.9) + Math.sin(state.windPhase * 2.7) * 0.55;
  state.bankDeg += gust * state.diff.wind * dt * 5.2;
  state.pitchDeg += Math.sin(state.windPhase * 1.7) * state.diff.wind * dt * 2.1;

  // --- speed: throttle, drag, gravity through pitch -------------------------
  let targetSpeed = 42 + state.throttle * 118 - state.pitchDeg * 1.15;
  if (state.flaps) targetSpeed -= 17;
  if (state.gearDown) targetSpeed -= 9;
  if (state.boost) targetSpeed += 27;
  if (state.onGround) targetSpeed = state.throttle * 92;
  const accel = state.onGround ? 0.55 : 0.42;
  state.speedKt += (targetSpeed - state.speedKt) * Math.min(1, dt * accel);

  // --- stall ----------------------------------------------------------------
  state.stalled = !state.onGround && state.speedKt < 56;
  if (state.stalled) {
    state.pitchDeg = Math.max(-24, state.pitchDeg - dt * 26);
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) state.events.push('warning');
  }

  // --- turn and move ---------------------------------------------------------
  const turnRate = Math.tan(state.bankDeg * Math.PI / 180) * 15.5 * clamp(105 / Math.max(45, state.speedKt), 0.55, 1.5);
  if (!state.onGround) state.headingDeg = (state.headingDeg + turnRate * dt + 360) % 360;
  const speedMs = state.speedKt * 0.5144;
  const hRad = state.headingDeg * Math.PI / 180;
  state.x += Math.sin(hRad) * speedMs * dt;
  state.z += Math.cos(hRad) * speedMs * dt;
  state.verticalMs = state.onGround ? 0 :
    Math.sin(state.pitchDeg * Math.PI / 180) * speedMs - (state.stalled ? 7.5 : 0) + (state.flaps ? 0.8 : 0);
  // Ground effect: the last metres cushion the sink, so a flare can save a landing.
  if (!state.onGround && state.verticalMs < 0 && state.alt - terrainHeightAt(state.x, state.z) < 16) {
    state.verticalMs *= 0.68;
  }
  state.alt += state.verticalMs * dt;
  state.propAngle += dt * (6 + state.throttle * 46);

  // --- fuel and clock ---------------------------------------------------------
  state.fuel -= dt * (0.1 + state.throttle * 0.27 + (state.boost ? 0.62 : 0));
  if (state.fuel <= 0) { state.fuel = 0; state.throttle = 0; }
  if (state.timeLeft <= 0) return fail(state, 'Waktu habis — paket pos tidak sampai sebelum gelap.');
  if (state.fuel <= 0 && state.alt < 60 && !state.onGround) {
    return fail(state, 'Bensin habis di atas selat. Mesin mati, pesawat meluncur turun.');
  }

  // --- rings ------------------------------------------------------------------
  const ring = RINGS[state.ringIndex];
  if (ring && !state.onGround) {
    const dx = ring.x - state.x, dz = ring.z - state.z, dy = ring.alt - state.alt;
    if (Math.hypot(dx, dz) < state.diff.ringSlack && Math.abs(dy) < state.diff.ringSlack * 0.82) {
      state.ringsDone += 1;
      state.ringIndex += 1;
      const gained = Math.round(1000 * state.diff.scoreMul);
      state.score += gained;
      state.timeLeft += 14;
      state.banner = state.ringIndex >= RINGS.length
        ? 'Semua ring selesai! Gas kecil, roda turun (G), mendarat di Pulau Senja.'
        : `Ring ${state.ringsDone}/${RINGS.length} — ${ring.label}  +${gained}  •  +14 dtk`;
      state.bannerUntil = state.time + 3.4;
      state.events.push('ring');
      spawnSparkles(state, 42, '#ffd76a');
    }
  }

  // --- ground contact -----------------------------------------------------------
  const ground = terrainHeightAt(state.x, state.z);
  if (state.onGround) {
    state.alt = RUNWAY.elevation;
    if (state.speedKt > 64 && state.pitchDeg > 7) {
      state.onGround = false;
      state.alt += 3;
      state.banner = 'Lepas landas lagi — selesaikan ring yang tersisa!';
      state.bannerUntil = state.time + 3;
    } else if (!onRunwayStrip(state.x, state.z, 60)) {
      return fail(state, 'Pesawat keluar dari ujung runway dan masuk ke semak.');
    }
  } else if (state.alt <= ground + 2) {
    const aligned = Math.abs(headingDifference(state.headingDeg, RUNWAY.headingDeg)) < 24;
    if (onRunwayStrip(state.x, state.z, 26) && ground <= RUNWAY.elevation + 1) {
      if (!state.gearDown) return fail(state, 'Mendarat tanpa roda (tekan G). Perut pesawat menghantam runway.');
      if (state.speedKt > 108) return fail(state, 'Terlalu cepat saat menyentuh runway — pesawat memantul keluar landasan.');
      if (state.verticalMs < -7.5) return fail(state, 'Turun terlalu keras. Roda patah di atas runway.');
      if (!aligned) return fail(state, 'Menyentuh runway menyamping. Luruskan hidung pesawat dulu.');
      state.alt = RUNWAY.elevation;
      if (state.ringsDone >= RINGS.length) {
        const smoothness = clamp(1 - Math.abs(state.verticalMs) / 7.5, 0, 1) * clamp(1 - Math.abs(state.speedKt - 72) / 60, 0.2, 1);
        return winFlight(state, smoothness);
      }
      // Early touchdown: refuel, small penalty, roll and take off again.
      state.onGround = true;
      state.fuel = Math.min(state.diff.fuel, state.fuel + 45);
      state.timeLeft -= 12;
      state.banner = 'Mendarat darurat: bensin +45, waktu −12 dtk. Gas penuh, tarik hidung untuk lepas landas!';
      state.bannerUntil = state.time + 4;
      state.events.push('ring');
    } else if (ground <= 3) {
      return fail(state, 'Pesawat menyentuh air terlalu keras dan tenggelam di selat.');
    } else {
      return fail(state, 'Pesawat menabrak lereng pulau. Jaga ketinggian di atas daratan.');
    }
  }

  // --- particles / banner housekeeping -----------------------------------------
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.time > state.bannerUntil) state.banner = '';
  state.shake = Math.max(0, state.shake - dt * 26);
}

export function toggleGear(state) {
  state.gearDown = !state.gearDown;
  state.banner = state.gearDown ? 'Roda turun — siap mendarat.' : 'Roda naik — pesawat lebih licin.';
  state.bannerUntil = state.time + 1.8;
  state.events.push('click');
}

export function toggleFlaps(state) {
  state.flaps = !state.flaps;
  state.banner = state.flaps ? 'Flaps turun — terbang pelan lebih stabil.' : 'Flaps naik.';
  state.bannerUntil = state.time + 1.8;
  state.events.push('click');
}
