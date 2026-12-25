// Every sound is synthesised, except voices: drop recordings into src/voices and they
// are picked up by name (see src/voices/README.md).
const files = import.meta.glob('./voices/*.{mp3,ogg,m4a,wav}', { eager: true, query: '?url', import: 'default' });
const VOICES = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.split('/').pop().match(/^[a-z]+/i)?.[0].toLowerCase();
  if (name) (VOICES[name] ??= []).push(url);
}

export class Sound {
  ctx = null;
  muted = false;
  clips = {};
  beat = 0;
  nextBeat = 0;
  music = false;

  /** Browsers only allow sound after a tap, so this runs on the first one. */
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.8;
      const squash = this.ctx.createDynamicsCompressor();
      this.out.connect(squash).connect(this.ctx.destination);
      const n = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.#loadVoices();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  async #loadVoices() {
    for (const [name, urls] of Object.entries(VOICES)) {
      for (const url of urls) {
        try {
          const data = await (await fetch(url)).arrayBuffer();
          (this.clips[name] ??= []).push(await this.ctx.decodeAudioData(data));
        } catch (err) {
          console.warn(`Voice clip "${name}" could not be loaded`, err);
        }
      }
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  suspend(on) {
    if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume());
  }

  #env(at, peak, attack, length) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    g.connect(this.out);
    return g;
  }

  tone({ f, to = f, type = 'sine', peak = 0.3, attack = 0.004, length = 0.2, delay = 0, at }) {
    const t = at ?? this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const v = 0.95 + Math.random() * 0.1;
    o.type = type;
    o.frequency.setValueAtTime(f * v, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to * v), t + length);
    o.connect(this.#env(t, peak, attack, length));
    o.start(t);
    o.stop(t + length + 0.05);
  }

  noise({ f, to = f, q = 1, type = 'bandpass', peak = 0.3, attack = 0.004, length = 0.2, delay = 0, at }) {
    const t = at ?? this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    s.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    s.connect(filter).connect(this.#env(t, peak, attack, length));
    s.start(t, Math.random());
    s.stop(t + length + 0.05);
  }

  /** Plays a recorded voice if there is one. Tries each name in turn. */
  voice(...names) {
    const list = names.map((n) => this.clips[n]).find((l) => l?.length);
    if (!list) return false;
    const s = this.ctx.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    s.playbackRate.value = 0.96 + Math.random() * 0.08;
    s.connect(this.out);
    s.start();
    return true;
  }

  /** A crowd of kids: many short sung vowels plus a breath of noise. */
  crowd(up, size = 1) {
    const now = this.ctx.currentTime;
    for (let i = 0; i < 9 * size; i++) {
      const t = now + Math.random() * 0.18;
      const length = (up ? 0.75 : 0.95) + Math.random() * 0.4;
      const base = 260 + Math.random() * 240;
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * (up ? 1.32 : 0.95), t + length * 0.3);
      o.frequency.linearRampToValueAtTime(base * (up ? 1.12 : 0.62), t + length);
      const g = this.#env(t, 0.05, 0.08, length);
      for (const [f, q] of up ? [[820, 7], [1250, 9]] : [[480, 7], [860, 9]]) {
        const b = this.ctx.createBiquadFilter();
        b.type = 'bandpass';
        b.frequency.value = f * (0.95 + Math.random() * 0.2);
        b.Q.value = q;
        o.connect(b).connect(g);
      }
      o.start(t);
      o.stop(t + length + 0.05);
    }
    this.noise({ f: up ? 1300 : 700, to: up ? 1900 : 420, q: 0.7, peak: 0.07 * size, attack: 0.15, length: 1.3 });
  }

  play(e) {
    if (!this.ctx || this.muted) return;
    const p = e.power ?? 1;
    switch (e.type) {
      case 'swing': this.noise({ f: 500, to: 1500, q: 1.4, peak: 0.1, attack: 0.03, length: 0.16 }); break;
      case 'hit': {
        const k = { perfect: 1, good: 0.8, ok: 0.6, edge: 0.35 }[e.band];
        this.tone({ f: 1050, to: 300, type: 'triangle', peak: 0.6 * k, length: 0.09 });
        this.tone({ f: 240, to: 90, peak: 0.7 * k, length: 0.16 });
        this.noise({ f: 2600, to: 900, q: 0.8, peak: 0.45 * k, length: 0.06 });
        if (e.band === 'perfect') this.tone({ f: 1570, type: 'sine', peak: 0.12, length: 0.5, delay: 0.02 });
        break;
      }
      case 'bounce': this.tone({ f: 210, to: 95, peak: 0.12 + 0.25 * p, length: 0.09 }); break;
      case 'wall':
        this.tone({ f: 320, to: 110, type: 'triangle', peak: 0.15 + 0.3 * p, length: 0.1 });
        this.noise({ f: 900, peak: 0.12 * p, length: 0.07 });
        break;
      case 'roof': this.tone({ f: 170, to: 70, peak: 0.45, length: 0.22 }); this.noise({ f: 500, peak: 0.2, length: 0.15 }); break;
      case 'tank':
        for (const [f, l] of [[96, 1.1], [193, 0.9], [287, 0.6]]) this.tone({ f, type: 'sine', peak: 0.4, length: l });
        this.noise({ f: 2200, to: 600, q: 0.6, peak: 0.25, attack: 0.05, length: 0.9 });
        break;
      case 'scooter':
        for (const d of [0, 0.2]) { this.tone({ f: 440, type: 'square', peak: 0.1, length: 0.15, delay: d }); this.tone({ f: 554, type: 'square', peak: 0.1, length: 0.15, delay: d }); }
        break;
      case 'glass':
        this.noise({ f: 5200, q: 0.5, type: 'highpass', peak: 0.55, length: 0.35 });
        for (let i = 0; i < 16; i++) this.tone({ f: 1800 + Math.random() * 4200, peak: 0.09, length: 0.12 + Math.random() * 0.3, delay: Math.random() * 0.5 });
        break;
      case 'bowled':
        for (let i = 0; i < 6; i++) { this.tone({ f: 420 - i * 25, to: 150, type: 'triangle', peak: 0.3, length: 0.08, delay: i * 0.055 }); this.noise({ f: 1100, peak: 0.16, length: 0.05, delay: i * 0.055 }); }
        break;
      case 'fumble': this.noise({ f: 700, peak: 0.2, length: 0.08 }); break;
      case 'fire': [523, 659, 784, 1047].forEach((f, i) => this.tone({ f, type: 'triangle', peak: 0.18, length: 0.25, delay: i * 0.07 })); break;
      case 'tick': this.tone({ f: 660, to: 880, type: 'triangle', peak: 0.15, length: 0.09 }); break;
      case 'outcome': this.#outcome(e.outcome); break;
    }
  }

  #outcome(o) {
    if (o.type === 'out') {
      this.voice(o.how, 'out');
      this.crowd(false, 1.2);
    } else if (['six', 'tank', 'scooter'].includes(o.type)) {
      this.voice(o.type, 'six');
      this.crowd(true, 1.5);
      this.#roll();
    } else if (o.type === 'four') {
      this.voice('four');
      this.crowd(true, 0.9);
    } else if (o.runs) this.tone({ f: 587, to: 784, type: 'triangle', peak: 0.14, length: 0.14 });
  }

  #dhin(at, peak = 0.32) {
    this.tone({ f: 118, to: 74, peak, length: 0.3, at });
  }

  #ta(at, peak = 0.14) {
    this.tone({ f: 415, to: 330, type: 'triangle', peak, length: 0.09, at });
    this.noise({ f: 1700, q: 2, peak: peak * 0.6, length: 0.04, at });
  }

  #roll() {
    const t = this.ctx.currentTime + 0.05;
    for (let i = 0; i < 8; i++) (i % 3 ? this.#ta(t + i * 0.085, 0.2) : this.#dhin(t + i * 0.085, 0.4));
  }

  /** A soft six-beat madal groove with a small original flute line over it. */
  update() {
    if (!this.ctx || this.muted || !this.music || this.ctx.state !== 'running') return;
    const len = 0.205;
    if (this.nextBeat < this.ctx.currentTime - 0.5) this.nextBeat = this.ctx.currentTime + 0.1;
    while (this.nextBeat < this.ctx.currentTime + 0.12) {
      const i = this.beat % 6;
      const at = this.nextBeat;
      if (i === 0) this.#dhin(at, 0.17);
      else if (i === 3) this.#dhin(at, 0.1);
      else if (i !== 1) this.#ta(at, 0.05);
      const tune = '5.653.2.312.3.565.1.6.5...3.2.3.216.1...'; // pentatonic scale steps
      const step = this.beat % 96;
      const note = { 1: 587, 2: 659, 3: 740, 5: 880, 6: 988 }[tune[step]];
      if (note) this.tone({ f: note, type: 'sine', peak: 0.035, attack: 0.04, length: 0.42, at });
      this.beat++;
      this.nextBeat += len;
    }
  }
}
