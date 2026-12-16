// Musique de fond rap et bruitages, fabriqués en direct avec Web Audio (aucun fichier son).
import { BPM, STEPS, stepDuration, stepTime, notesAt, midiToFreq } from '../src/music.js';

export function createAudio() {
  let ctx = null;
  let master, musicBus, sfxBus, noise;
  let playing = false;
  let timer = null;
  let bar = 0;
  let stepIdx = 0;
  let barStart = 0;
  let musicOn = true;
  try { musicOn = localStorage.getItem('touche-touche-musique') !== 'off'; } catch { /* rien */ }

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.55 : 0; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
    // Bruit blanc réutilisé (caisse claire, charleston, craquement de vinyle, souffles)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  const env = (g, t, a, peak, rel) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
  };
  const noiseSrc = (t, dur) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.start(t, Math.random(), dur);
    return s;
  };

  const inst = {
    kick(t, v, out) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      env(g, t, 0.003, 0.9 * v, 0.35);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.45);
    },
    snare(t, v, out) {
      const n = noiseSrc(t, 0.25); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
      env(g, t, 0.002, 0.55 * v, 0.18);
      n.connect(f).connect(g).connect(out);
      const o = ctx.createOscillator(); const g2 = ctx.createGain();
      o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
      env(g2, t, 0.002, 0.25 * v, 0.08);
      o.connect(g2).connect(out); o.start(t); o.stop(t + 0.15);
    },
    hat(t, v, out) {
      const n = noiseSrc(t, 0.06); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      f.type = 'highpass'; f.frequency.value = 7500;
      env(g, t, 0.001, 0.18 * v, 0.04);
      n.connect(f).connect(g).connect(out);
    },
    bass(t, v, out, note) {
      const o = ctx.createOscillator(); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = midiToFreq(note);
      f.type = 'lowpass'; f.frequency.value = 400;
      env(g, t, 0.01, 0.55 * v, 0.5);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.6);
    },
    stab(t, v, out, notes) {
      const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      f.type = 'lowpass'; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.3);
      env(g, t, 0.01, 0.09 * v, 0.35);
      f.connect(g).connect(out);
      for (const n of notes) {
        for (const det of [-7, 7]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth';
          o.frequency.value = midiToFreq(n); o.detune.value = det;
          o.connect(f); o.start(t); o.stop(t + 0.4);
        }
      }
    },
    crackle(t, out) {
      const n = noiseSrc(t, 0.01); const g = ctx.createGain(); const f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 3000;
      env(g, t, 0.0005, 0.05 * Math.random(), 0.006);
      n.connect(f).connect(g).connect(out);
    },
  };

  function schedule() {
    const ahead = ctx.currentTime + 0.12;
    while (barStart + stepTime(stepIdx) < ahead) {
      const t = barStart + stepTime(stepIdx);
      for (const n of notesAt(bar, stepIdx)) inst[n.inst](t, n.vel, musicBus, n.note ?? n.notes);
      if (Math.random() < 0.5) inst.crackle(t + Math.random() * stepDuration(), musicBus);
      stepIdx += 1;
      if (stepIdx >= STEPS) { stepIdx = 0; bar += 1; barStart += stepDuration() * STEPS; }
    }
  }

  function startMusic() {
    if (!init() || playing) return;
    ctx.resume?.();
    playing = true;
    bar = 0; stepIdx = 0; barStart = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 25);
  }
  function stopMusic() {
    playing = false;
    clearInterval(timer);
  }
  function toggleMusic() {
    musicOn = !musicOn;
    try { localStorage.setItem('touche-touche-musique', musicOn ? 'on' : 'off'); } catch { /* rien */ }
    if (musicBus) musicBus.gain.setTargetAtTime(musicOn ? 0.55 : 0, ctx.currentTime, 0.05);
    return musicOn;
  }

  // Bruitages du jeu
  function sfx(type) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const tone = (f0, f1, dur, wave = 'sine', vol = 0.3) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(g, t, 0.005, vol, dur); o.connect(g).connect(sfxBus); o.start(t); o.stop(t + dur + 0.05);
    };
    const whoosh = (f0, f1, dur, vol = 0.3) => {
      const n = noiseSrc(t, dur + 0.05); const f = ctx.createBiquadFilter(); const g = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(g, t, 0.01, vol, dur); n.connect(f).connect(g).connect(sfxBus);
    };
    switch (type) {
      case 'jump': tone(300, 600, 0.15, 'square', 0.08); break;
      case 'pad': tone(180, 900, 0.45, 'sine', 0.3); break;
      case 'boost': tone(200, 1200, 0.3, 'sawtooth', 0.08); break;
      case 'slide': whoosh(2500, 400, 0.45, 0.35); break;
      case 'sprint': whoosh(600, 2400, 0.3, 0.25); break;
      case 'bond': whoosh(300, 3000, 0.2, 0.35); break;
      case 'glu': tone(160, 60, 0.3, 'sine', 0.35); break;
      case 'rugissement': tone(110, 55, 0.6, 'sawtooth', 0.18); whoosh(400, 120, 0.6, 0.3); break;
      case 'tag': tone(880, 880, 0.12, 'square', 0.12); setTimeout(() => sfx('tag2'), 120); break;
      case 'tag2': tone(660, 660, 0.18, 'square', 0.12); break;
      default: break;
    }
  }

  return {
    unlock: () => { init(); ctx?.resume?.(); },
    startMusic, stopMusic, toggleMusic, sfx,
    get musicOn() { return musicOn; },
    get playing() { return playing; },
    bpm: BPM,
  };
}
