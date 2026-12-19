// main.js — wires input, the game loop, sound events and screenshot staging.
// Senja di Atas Selat: deliver the mail through six glowing rings between
// sunset islands, then land on the Pulau Senja runway before dark.

import { createGame, startFlight, updateFlight, toggleGear, toggleFlaps } from './flight.js';
import { drawScene, BUTTONS } from './render.js';
import { SoundEngine } from './audio.js';
import { RINGS, RUNWAY } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundEngine();
const state = createGame('normal');
const input = { keys: new Set(), mouseDown: false, mouseX: 640, mouseY: 400 };

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// Deterministic staging for screenshots: exact pose, frozen clock, no audio.
function stageShot(name) {
  if (name === 'title') {
    Object.assign(state, createGame('normal'));
    state.mode = 'title';
    state.x = -260; state.z = 60; state.alt = 335; state.headingDeg = 6;
    state.bankDeg = 13; state.pitchDeg = 3; state.speedKt = 112; state.throttle = 0.7;
    state.ringIndex = 0;
    return 12.4;
  }
  startFlight(state);
  if (name === 'flight') {
    // Banked toward ring 1, islands and volcano either side, sun glitter ahead.
    state.x = -64; state.z = 664; state.alt = 339; state.headingDeg = 7;
    state.bankDeg = 13; state.pitchDeg = 4; state.speedKt = 118; state.throttle = 0.74;
    state.score = 0; state.time = 18; state.timeLeft = 252; state.fuel = 88;
    state.banner = 'Ring pertama di depan — luruskan sayap, jaga kecepatan!';
    state.bannerUntil = 999;
    return 21.7;
  }
  if (name === 'ring') {
    // Just flown through ring 3 beside the volcano, sparkles still falling.
    state.x = -548; state.z = 2915; state.alt = 316; state.headingDeg = 3;
    state.bankDeg = -13; state.pitchDeg = 5; state.speedKt = 124; state.throttle = 0.8;
    state.ringIndex = 2; state.ringsDone = 2; state.score = 3000;
    state.time = 74; state.timeLeft = 196; state.fuel = 63;
    state.banner = 'Melewati Ring 3 — Lereng Gunung Api!';
    state.bannerUntil = 999;
    for (let i = 0; i < 46; i++) {
      state.particles.push({
        x: 300 + ((i * 173) % 680), y: 150 + ((i * 211) % 380),
        vx: 0, vy: 0, life: 0.5 + (i % 5) * 0.14, colour: i % 3 ? '#ffd76a' : '#8ef2c8',
      });
    }
    return 33.2;
  }
  if (name === 'landing') {
    // On final: runway ahead, gear and flaps down, PAPI lights in view.
    state.x = 74; state.z = 7805; state.alt = 112; state.headingDeg = 355;
    state.bankDeg = -8; state.pitchDeg = -5; state.speedKt = 79; state.throttle = 0.34;
    state.gearDown = true; state.flaps = true; state.verticalMs = -3.4;
    state.ringIndex = RINGS.length; state.ringsDone = RINGS.length;
    state.score = 9000; state.time = 168; state.timeLeft = 102; state.fuel = 31;
    state.banner = 'Final approach — roda turun, flaps turun, turun pelan…';
    state.bannerUntil = 999;
    return 47.9;
  }
  if (name === 'win') {
    state.mode = 'win';
    state.x = 0; state.z = RUNWAY.zNear + 420; state.alt = RUNWAY.elevation;
    state.headingDeg = 0; state.bankDeg = 0; state.pitchDeg = 0; state.speedKt = 0;
    state.gearDown = true; state.flaps = true;
    state.ringIndex = RINGS.length; state.ringsDone = RINGS.length;
    state.score = 14250; state.stars = 3; state.time = 181; state.timeLeft = 89; state.fuel = 27;
    state.landingGrade = 'Mendarat mulus seperti sutra';
    return 58.3;
  }
  return null;
}

let frozenTime = shot ? stageShot(shot) : null;
if (shot && frozenTime === null) frozenTime = stageShot('flight');

// Exposed for scripted play-tests (read-only convenience, not used by the game).
window.SENJA = { state, startFlight: () => startFlight(state) };

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (800 / rect.height),
  };
}

function inside(point, btn) {
  return point.x >= btn.x && point.x <= btn.x + btn.w && point.y >= btn.y && point.y <= btn.y + btn.h;
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  input.mouseX = p.x; input.mouseY = p.y;
});

canvas.addEventListener('pointerdown', (event) => {
  sound.ensure();
  const p = canvasPoint(event);
  input.mouseX = p.x; input.mouseY = p.y;
  if (state.mode === 'title') {
    for (const btn of BUTTONS.difficulty) {
      if (inside(p, btn)) {
        const best = state.bestScore;
        Object.assign(state, createGame(btn.key));
        state.bestScore = best;
        sound.click();
        return;
      }
    }
    if (inside(p, BUTTONS.start)) { startFlight(state); sound.click(); return; }
  }
  if ((state.mode === 'win' || state.mode === 'loss') && inside(p, BUTTONS.again)) {
    startFlight(state); sound.click(); return;
  }
  input.mouseDown = true;
});

window.addEventListener('pointerup', () => { input.mouseDown = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  if (state.mode === 'flying') {
    state.throttle = Math.max(0, Math.min(1, state.throttle - Math.sign(event.deltaY) * 0.06));
  }
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  sound.ensure();
  input.keys.add(event.code);
  if (event.code === 'Enter' && state.mode === 'title') startFlight(state);
  else if (event.code === 'Enter' && (state.mode === 'win' || state.mode === 'loss')) startFlight(state);
  else if (event.code === 'KeyP') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused' || state.mode === 'help') state.mode = 'flying';
  } else if (event.code === 'KeyH') {
    if (state.mode === 'flying' || state.mode === 'paused') state.mode = 'help';
    else if (state.mode === 'help') state.mode = 'flying';
  } else if (event.code === 'KeyR' && state.mode !== 'title') startFlight(state);
  else if (event.code === 'KeyM') {
    const muted = sound.toggleMute();
    state.banner = muted ? 'Suara mati.' : 'Suara hidup.';
    state.bannerUntil = state.time + 1.6;
  } else if (event.code === 'KeyG' && state.mode === 'flying') toggleGear(state);
  else if (event.code === 'KeyF' && state.mode === 'flying') toggleFlaps(state);
  else if (event.code === 'Digit1' && state.mode === 'title') Object.assign(state, createGame('santai'));
  else if (event.code === 'Digit2' && state.mode === 'title') Object.assign(state, createGame('normal'));
  else if (event.code === 'Digit3' && state.mode === 'title') Object.assign(state, createGame('badai'));
});
window.addEventListener('keyup', (event) => input.keys.delete(event.code));
window.addEventListener('blur', () => { input.keys.clear(); input.mouseDown = false; });

function drainEvents() {
  for (const event of state.events.splice(0)) {
    if (event === 'ring') sound.ringChime();
    else if (event === 'win') sound.jingle(true);
    else if (event === 'crash') sound.crash();
    else if (event === 'warning') sound.warning();
    else if (event === 'click') sound.click();
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (frozenTime !== null) {
    drawScene(ctx, state, frozenTime);
    requestAnimationFrame(frame);
    return;
  }
  updateFlight(state, input, dt);
  drainEvents();
  sound.setEngine(state.throttle, state.speedKt, state.mode === 'flying');
  drawScene(ctx, state, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
