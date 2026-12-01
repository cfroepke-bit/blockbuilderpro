'use strict';
// All sound is made by code with Web Audio: footsteps, skating, city and wind ambience, and original
// music. Tunes are generated from a per-realm mood and seed, so there are no audio files at all.

const MUSIC_MOODS = {
  // root = MIDI note, scale = semitones, chords = scale degrees, beat = seconds per beat
  northpole: { seed: 4101, root: 62, scale: [0, 2, 4, 7, 9], chords: [0, 3, 1, 4], beat: 0.42, wave: 'triangle' },
  journey:   { seed: 5207, root: 65, scale: [0, 2, 5, 7, 9], chords: [0, 2, 4, 1], beat: 0.38, wave: 'sine' },
  newyork:   { seed: 6311, root: 57, scale: [0, 3, 5, 7, 10], chords: [0, 2, 3, 1], beat: 0.46, wave: 'triangle' },
  indoors:   { seed: 7411, root: 60, scale: [0, 2, 4, 7, 9], chords: [0, 4, 2, 3], beat: 0.6, wave: 'sine' },
  overworld: { seed: 8513, root: 55, scale: [0, 2, 3, 7, 10], chords: [0, 3, 2, 4], beat: 0.64, wave: 'sine' },
};

// Compose one 32-step tune (8 bars, 4 steps each): two short ideas arranged A A B A.
function composeTune(mood, variation) {
  const rng = mulberry32(mood.seed + variation * 977);
  const idea = () => {
    const out = [];
    let deg = Math.floor(rng() * 4) + 2;
    for (let i = 0; i < 8; i++) {
      deg = Math.max(0, Math.min(9, deg + Math.floor(rng() * 5) - 2));
      out.push(i % 4 === 0 || rng() < 0.55 ? deg : null); // null = rest
    }
    return out;
  };
  const a = idea(), b = idea();
  return [...a, ...a, ...b, ...a];
}

function moodNote(mood, degree) {
  const n = mood.scale.length;
  return mood.root + mood.scale[degree % n] + 12 * Math.floor(degree / n);
}

function stepSurface(key) {
  if (/snow|icing|marshmallow/.test(key)) return 'snow';
  if (/planks|log|bookshelf/.test(key)) return 'wood';
  if (/grass|dirt|sand|gravel|clay|leaves|wool|carpet|hay/.test(key)) return 'soft';
  return 'hard';
}

const Sound = {
  ctx: null, noise: null, stepDist: 0, cityT: 5,
  music: { mood: null, tune: null, step: 0, next: 0, variation: 0 },

  // Browsers only allow sound after a click or key press, so this runs on the first one.
  start() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      const c = this.ctx;
      this.master = this.gain(c.destination, 1);
      this.musicBus = this.gain(this.master, 0);
      this.fxBus = this.gain(this.master, 0);
      const len = c.sampleRate * 2;
      this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.city = this.loop('lowpass', 190, 0.5);
      this.wind = this.loop('bandpass', 420, 0.8);
      this.skate = this.loop('bandpass', 2600, 1.2);
      this.applyVolume();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {});
  },

  gain(to, v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  },

  // Endless filtered noise; returns its filter and volume so they can be changed while playing
  loop(type, freq, q) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.gain(this.fxBus, 0);
    s.buffer = this.noise; s.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    s.connect(f); f.connect(g); s.start();
    return { f, g };
  },

  applyVolume() {
    if (!this.ctx) return;
    const s = G.settings, t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(s.muted ? 0 : s.musicVol * 0.5, t, 0.1);
    this.fxBus.gain.setTargetAtTime(s.muted ? 0 : s.fxVol, t, 0.05);
  },

  toggleMute() {
    G.settings.muted = !G.settings.muted;
    Storage.saveSettings(G.settings);
    $('#setMute').checked = G.settings.muted;
    this.applyVolume();
    toast(G.settings.muted ? '🔇 Sound off' : '🔊 Sound on', 1200);
  },

  tone(bus, freq, at, dur, vol, wave = 'sine', endFreq = 0) {
    const c = this.ctx, o = c.createOscillator(), g = this.gain(bus, 0);
    o.type = wave;
    o.frequency.setValueAtTime(freq, at);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.03, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    o.onended = () => g.disconnect();
    o.start(at); o.stop(at + dur + 0.02);
  },

  burst(type, freq, dur, vol, delay = 0) {
    const c = this.ctx, at = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = this.gain(this.fxBus, 0);
    s.buffer = this.noise;
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g);
    s.onended = () => g.disconnect();
    s.start(at, Math.random() * 1.5, dur + 0.02);
  },

  ready() { return !!this.ctx && this.ctx.state === 'running' && !G.settings.muted; },

  play(name) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime, fx = this.fxBus;
    if (name === 'break') this.burst('lowpass', 900, 0.16, 0.35);
    else if (name === 'place') { this.burst('lowpass', 500, 0.08, 0.3); this.tone(fx, 150, t, 0.09, 0.15, 'sine', 90); }
    else if (name === 'treasure') [0, 4, 9].forEach((n, i) => this.tone(fx, 660 * Math.pow(2, n / 12), t + i * 0.09, 0.35, 0.13));
    else if (name === 'quest') [0, 5, 9, 14].forEach((n, i) => this.tone(fx, 392 * Math.pow(2, n / 12), t + i * 0.13, 0.6, 0.15, 'triangle'));
    else if (name === 'coin') [0, 5].forEach((n, i) => this.tone(fx, 880 * Math.pow(2, n / 12), t + i * 0.05, 0.18, 0.09));
    else if (name === 'boost') this.tone(fx, 260, t, 0.35, 0.12, 'triangle', 780);
    else if (name === 'horn') [1, 1.26].forEach(m => this.tone(fx, 330 * m, t, 0.3, 0.05, 'square'));
    else if (name === 'trick') this.burst('highpass', 1800, 0.3, 0.14);
    else if (name === 'land') [0, 7].forEach((n, i) => this.tone(fx, 520 * Math.pow(2, n / 12), t + i * 0.07, 0.25, 0.12, 'triangle'));
    else if (name === 'wobble') this.tone(fx, 320, t, 0.4, 0.12, 'triangle', 130);
    else if (name === 'taxi') { this.tone(fx, 75, t, 1.2, 0.2, 'sawtooth', 150); this.tone(fx, 350, t, 0.15, 0.05, 'square'); }
    else if (name === 'travel') this.tone(fx, 180, t, 0.9, 0.12, 'sine', 720);
  },

  footstep(key) {
    const v = 0.85 + Math.random() * 0.3;
    const s = stepSurface(key);
    if (s === 'snow') { // two quick crunches
      this.burst('bandpass', 1500 * v, 0.07, 0.3);
      this.burst('bandpass', 2300 * v, 0.06, 0.2, 0.055);
    } else if (s === 'wood') this.burst('lowpass', 420 * v, 0.09, 0.4);
    else if (s === 'soft') this.burst('lowpass', 800 * v, 0.08, 0.2);
    else this.burst('bandpass', 1000 * v, 0.045, 0.28);
  },

  // Called every frame
  update(dt) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const active = !!G.world && G.state !== 'menu' && G.state !== 'loading';
    const playing = active && G.state === 'playing';
    const realm = active ? G.realm : null;
    const indoors = !!realm && !!REALMS[realm].interior;
    const set = (param, v) => param.setTargetAtTime(v, t, 0.3);

    set(this.city.g.gain, realm === 'newyork' ? 0.3 : 0);
    set(this.wind.g.gain, active && !indoors ? (realm === 'newyork' ? 0.015 : 0.05 + 0.02 * Math.sin(t * 0.5)) : 0);
    this.wind.f.frequency.setTargetAtTime(420 + 160 * Math.sin(t * 0.31), t, 0.5);

    // A faraway horn now and then in the city
    if (realm === 'newyork') {
      this.cityT -= dt;
      if (this.cityT <= 0) {
        this.cityT = 7 + Math.random() * 12;
        const f = 280 + Math.random() * 120, beeps = Math.random() < 0.4 ? 2 : 1;
        for (let i = 0; i < beeps; i++) {
          this.tone(this.fxBus, f, t + i * 0.3, 0.22, 0.025, 'square');
          this.tone(this.fxBus, f * 1.26, t + i * 0.3, 0.22, 0.018, 'square');
        }
      }
    }

    const p = G.player;
    const speed = p ? Math.hypot(p.vel.x, p.vel.z) : 0;
    const gliding = playing && (p.skating || p.drive) && p.onGround;
    this.skate.g.gain.setTargetAtTime(gliding ? Math.min(0.13, speed * 0.015) : 0, t, 0.06);
    if (playing && p.onGround && !p.skating && !p.drive && !p.flying && !p.inWater && speed > 0.6) {
      this.stepDist += speed * dt;
      if (this.stepDist > 2.1) {
        this.stepDist = 0;
        const id = p.groundBlock(G.world);
        if (id) this.footstep(BLOCKS[id].key);
      }
    }
    this.updateMusic(active ? (indoors ? 'indoors' : realm) : null);
  },

  updateMusic(moodKey) {
    const M = this.music, now = this.ctx.currentTime;
    if (!moodKey) { M.mood = null; return; }
    if (M.mood !== moodKey) {
      M.mood = moodKey; M.step = 0; M.variation = 0; M.next = now + 1.5;
      M.tune = composeTune(MUSIC_MOODS[moodKey], 0);
    }
    if (M.next < now) M.next = now + 0.05; // skip what was missed while muted or in another tab
    const mood = MUSIC_MOODS[moodKey];
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    while (M.next < now + 0.2) {
      const deg = M.tune[M.step], at = M.next;
      if (deg !== null) {
        const f = hz(moodNote(mood, deg));
        this.tone(this.musicBus, f, at, mood.beat * 1.9, 0.16, mood.wave);
        this.tone(this.musicBus, f * 2, at, mood.beat * 0.9, 0.035);
      }
      if (M.step % 4 === 0) { // soft chord under each bar
        const c = mood.chords[(M.step / 4) % mood.chords.length];
        for (const d of [c, c + 2, c + 4]) this.tone(this.musicBus, hz(moodNote(mood, d) - 12), at, mood.beat * 3.9, 0.06);
      }
      M.next += mood.beat;
      if (++M.step >= M.tune.length) {
        M.step = 0;
        M.variation = (M.variation + 1) % 6;
        M.tune = composeTune(mood, M.variation);
        M.next += mood.beat * 8; // a short rest between tunes
      }
    }
  },

  bind() {
    const s = G.settings;
    const wake = () => this.start();
    document.addEventListener('pointerdown', wake);
    document.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {});
    });
    const mu = $('#setMusic'), fx = $('#setFx'), mute = $('#setMute');
    mu.value = s.musicVol; fx.value = s.fxVol; mute.checked = s.muted;
    const changed = () => {
      $('#musicVal').textContent = Math.round(s.musicVol * 100) + '%';
      $('#fxVal').textContent = Math.round(s.fxVol * 100) + '%';
      this.applyVolume();
    };
    changed();
    mu.oninput = () => { s.musicVol = +mu.value; changed(); Storage.saveSettings(s); };
    fx.oninput = () => { s.fxVol = +fx.value; changed(); Storage.saveSettings(s); };
    mute.onchange = () => { s.muted = mute.checked; changed(); Storage.saveSettings(s); };
  },
};
