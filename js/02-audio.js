// ===== 02-audio.js — звук и музыка =====

const audio = {
  ctx: null, master: null, enabled: true, _ready: false,
  // Кэш шумовых AudioBuffer по длительности (bucket = 10мс) + 3 варианта
  // round-robin. Раньше каждый вызов noise() создавал буфер заново
  // (4410–8820 Math.random() сэмплов на shot/thud/chop) — это заметная
  // нагрузка в бою, десятки аллокаций/сек.
  _buffers: new Map(),
  _getNoiseBuffer(dur) {
    const bucket = Math.max(1, Math.round(dur * 100));
    const VARIANTS = 3;
    const rrKey = bucket + ':rr';
    const rr = this._buffers.get(rrKey) || 0;
    this._buffers.set(rrKey, (rr + 1) % VARIANTS);
    const key = bucket + ':' + rr;
    let buf = this._buffers.get(key);
    if (buf) return buf;
    const bufSize = Math.max(32, Math.floor(this.ctx.sampleRate * (bucket / 100)));
    buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    this._buffers.set(key, buf);
    return buf;
  },
  init() {
    if (this._ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(this.ctx.destination);
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 6;
      comp.connect(this.ctx.destination);
      this.master.disconnect();
      this.master.connect(comp);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(comp);
      this._ready = true;
      if (window._pendingAudioSettings) {
        this.enabled = window._pendingAudioSettings.soundOn;
        this.master.gain.value = this.enabled ? window._pendingAudioSettings.volume : 0;
      }
    } catch(e) { this.enabled = false; }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  tone({freq=440, freqEnd=null, dur=0.1, type='sine', vol=0.2, attack=0.005, delay=0}) {
    if (!this.enabled || !this._ready) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  },
  noise({dur=0.1, vol=0.2, filter=1000, filterType='lowpass', delay=0}) {
    if (!this.enabled || !this._ready) return;
    const t = this.ctx.currentTime + delay;
    const buf = this._getNoiseBuffer(dur);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType; filt.frequency.value = filter;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  },
  pop()     { this.tone({freq: 700, freqEnd: 1300, dur: 0.075, type: 'sine', vol: 0.16}); },
  error()   { this.tone({freq: 220, freqEnd: 150, dur: 0.16, type: 'square', vol: 0.1}); },
  shoot()   {
    this.tone({freq: 1400, freqEnd: 300, dur: 0.08, type: 'square', vol: 0.12});
    this.noise({dur: 0.05, vol: 0.07, filter: 2400, filterType: 'highpass'});
  },
  thud()    {
    this.tone({freq: 95, freqEnd: 40, dur: 0.22, type: 'sine', vol: 0.28});
    this.noise({dur: 0.14, vol: 0.14, filter: 340});
  },
  chop(volMul = 1)    {
    this.noise({dur: 0.07, vol: 0.09 * volMul, filter: 650});
    this.tone({freq: 180, freqEnd: 80, dur: 0.1, type: 'sawtooth', vol: 0.05 * volMul});
  },
  coin()    {
    this.tone({freq: 880,  dur: 0.05, type: 'square', vol: 0.08});
    this.tone({freq: 1320, dur: 0.09, type: 'square', vol: 0.08, delay: 0.05});
  },
  build()   { this.tone({freq: 520, freqEnd: 720, dur: 0.07, type: 'triangle', vol: 0.13}); },
  levelUp() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({freq: f, dur: 0.22, type: 'sine', vol: 0.16, delay: i * 0.065}));
  },
  questDone() {
    [784, 1046, 1318].forEach((f, i) => this.tone({freq: f, dur: 0.22, type: 'triangle', vol: 0.15, delay: i * 0.07}));
  },
  bossSpawn() {
    this.tone({freq: 70, freqEnd: 38, dur: 1.3, type: 'sawtooth', vol: 0.3});
    this.noise({dur: 0.9, vol: 0.14, filter: 250});
  },
  victory() {
    [523, 659, 784, 1046, 1318, 1046, 1318, 1568].forEach((f, i) => this.tone({freq: f, dur: 0.35, type: 'triangle', vol: 0.19, delay: i * 0.12}));
  },
  prestige() {
    [261, 392, 523, 784].forEach((f, i) => this.tone({freq: f, dur: 0.5, type: 'sine', vol: 0.2, delay: i * 0.15}));
  },
  bird(mul = 1) {
    if (Math.random() < 0.5) this.tone({freq: 1800 + Math.random()*400, freqEnd: 2400, dur: 0.08, type: 'sine', vol: 0.05 * mul});
    else this.tone({freq: 2200, freqEnd: 1600, dur: 0.09, type: 'sine', vol: 0.05 * mul});
  },
  // ── UI-клики ────────────────────────────────────────────────────────
  uiClick() {
    this.tone({ freq: 780, freqEnd: 1080, dur: 0.05, type: 'sine', vol: 0.10 });
    this.noise({ dur: 0.02, vol: 0.03, filter: 3000, filterType: 'highpass' });
  },
  uiTab() {
    this.tone({ freq: 520, freqEnd: 780, dur: 0.07, type: 'triangle', vol: 0.10 });
  },
  kingRoar() {
    this.tone({ freq: 180, freqEnd: 380, dur: 0.18, type: 'sawtooth', vol: 0.16 });
    this.tone({ freq: 360, freqEnd: 720, dur: 0.15, type: 'triangle', vol: 0.10, delay: 0.04 });
    this.noise({ dur: 0.12, vol: 0.06, filter: 600 });
  },
  // Критический крик: ниже тон, длиннее, громче + второй «эхо»-удар.
  // Раньше King.kingRoar() вызывал audio.kingRoarCrit() — метода не было,
  // летел TypeError, крит проходил «молча» + спам в консоли.
  kingRoarCrit() {
    this.tone({ freq: 110, freqEnd: 220, dur: 0.32, type: 'sawtooth', vol: 0.24 });
    this.tone({ freq: 220, freqEnd: 440, dur: 0.28, type: 'square',   vol: 0.14, delay: 0.03 });
    this.tone({ freq: 330, freqEnd: 660, dur: 0.22, type: 'triangle', vol: 0.12, delay: 0.08 });
    this.noise({ dur: 0.22, vol: 0.10, filter: 500 });
    // Повторный «раскат» через 120 мс — отличает крит от обычного крика на слух.
    this.tone({ freq: 90, freqEnd: 50, dur: 0.30, type: 'sawtooth', vol: 0.14, delay: 0.12 });
    this.noise({ dur: 0.18, vol: 0.08, filter: 380, delay: 0.12 });
  },
};
const music = {
  enabled: true,
  playing: false,
  volume: 0.35,
  _timer: null,
  _step: 0,
  _bar: 0,
  bpm: 64,
  progression: [
    { bass: 110.00, notes: [220.00, 261.63, 329.63, 440.00] },
    { bass:  87.31, notes: [174.61, 220.00, 261.63, 349.23] },
    { bass: 130.81, notes: [261.63, 329.63, 392.00, 523.25] },
    { bass:  98.00, notes: [196.00, 246.94, 293.66, 392.00] },
  ],
  start() {
    if (this.playing) return;
    if (!audio._ready || !audio.musicGain) return;
    this.playing = true;
    this._step = 0;
    this._bar = 0;
    const now = audio.ctx.currentTime;
    audio.musicGain.gain.cancelScheduledValues(now);
    audio.musicGain.gain.setValueAtTime(audio.musicGain.gain.value, now);
    audio.musicGain.gain.linearRampToValueAtTime(this.volume, now + 2.5);
    this._schedule();
  },
  stop() {
    if (!this.playing) return;
    this.playing = false;
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    if (audio._ready && audio.musicGain) {
      const now = audio.ctx.currentTime;
      audio.musicGain.gain.cancelScheduledValues(now);
      audio.musicGain.gain.setValueAtTime(audio.musicGain.gain.value, now);
      audio.musicGain.gain.linearRampToValueAtTime(0, now + 1.2);
    }
  },
  setVolume(v) {
    this.volume = v;
    if (this.playing && audio._ready && audio.musicGain) {
      const now = audio.ctx.currentTime;
      audio.musicGain.gain.cancelScheduledValues(now);
      audio.musicGain.gain.setValueAtTime(audio.musicGain.gain.value, now);
      audio.musicGain.gain.linearRampToValueAtTime(v, now + 0.25);
    }
  },
  _schedule() {
    if (!this.playing) return;
    const ch = this.progression[this._bar % this.progression.length];
    const beatDur = 60 / this.bpm;
    const stepDur = beatDur / 2;
    if (this._step === 0) {
      this._tone(ch.bass, 3.0, 'sine', 0.24);
      this._tone(ch.bass * 2, 3.0, 'triangle', 0.06);
    }
    if (this._step % 2 === 0 || Math.random() < 0.28) {
      const idx = Math.floor(Math.random() * ch.notes.length);
      this._tone(ch.notes[idx], 1.5, 'triangle', 0.07);
    }
    this._step++;
    if (this._step >= 8) { this._step = 0; this._bar++; }
    this._timer = setTimeout(() => this._schedule(), stepDur * 1000);
  },
  _tone(freq, dur, type, vol) {
    if (!audio._ready || !audio.musicGain) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(audio.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  },
};
