// audio.js — every sound is synthesised live with WebAudio. No files, no network.
// Engine hum follows the throttle; rings chime; win and loss get little jingles.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    // Propeller engine: two detuned saws through a low-pass filter.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 2.2;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(ctx.destination);
    this.engineOsc.start(); sub.start();
    this.engineSub = sub; this.engineFilter = filter;

    // Wind: filtered noise whose level follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 780; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain); this.windGain.connect(ctx.destination);
    noise.start();
  }

  setEngine(throttle, speedKt, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying && !this.muted;
    const rpm = 52 + throttle * 96;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineSub.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(340 + throttle * 620, t, 0.1);
    this.engineGain.gain.setTargetAtTime(on ? 0.035 + throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(on ? Math.min(0.05, speedKt / 3200) : 0, t, 0.2);
  }

  tone(freq, start, dur, type = 'sine', gain = 0.12) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(start); osc.stop(start + dur + 0.05);
  }

  click() { if (this.ctx) this.tone(660, this.ctx.currentTime, 0.07, 'triangle', 0.06); }
  warning() { if (this.ctx) this.tone(1180, this.ctx.currentTime, 0.11, 'square', 0.035); }

  ringChime() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(880, t, 0.34, 'sine', 0.13);
    this.tone(1318, t + 0.09, 0.42, 'sine', 0.12);
    this.tone(1760, t + 0.18, 0.5, 'sine', 0.08);
  }

  jingle(win) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = win ? [523, 659, 784, 1046, 784, 1046] : [392, 330, 262, 196];
    notes.forEach((f, i) => this.tone(f, t + i * 0.16, 0.42, 'triangle', 0.13));
  }

  crash() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const len = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420;
    const g = ctx.createGain(); g.gain.value = 0.3;
    src.connect(low); low.connect(g); g.connect(ctx.destination);
    src.start(t);
    this.jingle(false);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.ctx) this.setEngine(0, 0, false);
    return this.muted;
  }
}
