/* Pip's Woodland Pinball - arcade sound effects via pure Web Audio synthesis (no audio files). */
(function (root) {
  'use strict';

  function ArcadeAudio() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuf = null;
  }

  ArcadeAudio.prototype.unlock = function () {
    try {
      if (!this.ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 0.5;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* audio unavailable: play silently */ }
  };

  ArcadeAudio.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
  };

  ArcadeAudio.prototype.tone = function (o) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (o.delay || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + o.dur);
    const vol = o.vol == null ? 0.3 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + o.dur + 0.02);
  };

  ArcadeAudio.prototype.noise = function (o) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (o.delay || 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.freq1) f.frequency.exponentialRampToValueAtTime(o.freq1, t0 + o.dur);
    f.Q.value = o.q || 1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.3 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0); src.stop(t0 + o.dur + 0.02);
  };

  const P = ArcadeAudio.prototype;
  P.flipper = function () { this.noise({ dur: 0.05, freq: 2400, vol: 0.35, q: 2 }); this.tone({ f0: 180, f1: 90, dur: 0.06, type: 'square', vol: 0.18 }); };
  P.flipperDown = function () { this.noise({ dur: 0.035, freq: 1400, vol: 0.18 }); };
  P.bumper = function (i) { const base = [620, 780, 520][i % 3]; this.tone({ f0: base, f1: base * 1.9, dur: 0.16, type: 'triangle', vol: 0.35 }); this.tone({ f0: base * 2, f1: base * 3, dur: 0.1, type: 'sine', vol: 0.15, delay: 0.02 }); };
  P.sling = function () { this.noise({ dur: 0.07, freq: 900, freq1: 3000, vol: 0.4, q: 1.5 }); this.tone({ f0: 300, f1: 700, dur: 0.08, type: 'square', vol: 0.12 }); };
  P.target = function () { [1318, 1760, 2093].forEach((f, i) => this.tone({ f0: f, dur: 0.18, type: 'sine', vol: 0.2, delay: i * 0.04 })); };
  P.spinner = function () { this.tone({ f0: 2200, f1: 1800, dur: 0.04, type: 'square', vol: 0.08 }); };
  P.plunger = function (power) { this.noise({ dur: 0.12, freq: 500, freq1: 1800, vol: 0.35 }); this.tone({ f0: 120, f1: 240 + power * 200, dur: 0.18, type: 'triangle', vol: 0.3 }); };
  P.rollover = function (n) { const f = 660 * Math.pow(1.26, n || 0); this.tone({ f0: f, dur: 0.14, type: 'triangle', vol: 0.25 }); this.tone({ f0: f * 1.5, dur: 0.14, type: 'sine', vol: 0.12, delay: 0.06 }); };
  P.laneComplete = function () { [523, 659, 784, 1046].forEach((f, i) => this.tone({ f0: f, dur: 0.2, type: 'triangle', vol: 0.25, delay: i * 0.08 })); };
  P.ballSave = function () { [880, 1175, 1568].forEach((f, i) => this.tone({ f0: f, dur: 0.25, type: 'sine', vol: 0.25, delay: i * 0.1 })); };
  P.drain = function () { this.tone({ f0: 500, f1: 90, dur: 0.7, type: 'sawtooth', vol: 0.18 }); };
  P.launchReady = function () { this.tone({ f0: 440, f1: 660, dur: 0.12, type: 'sine', vol: 0.15 }); };
  P.wall = function (impact) { this.noise({ dur: 0.03, freq: 3000, vol: Math.min(0.15, impact / 8000) }); };
  P.nudge = function () { this.noise({ dur: 0.12, freq: 200, vol: 0.4, filter: 'lowpass' }); };
  P.tilt = function () { [200, 160, 120].forEach((f, i) => this.tone({ f0: f, dur: 0.3, type: 'square', vol: 0.2, delay: i * 0.25 })); };
  P.fanfare = function () { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone({ f0: f, dur: 0.28, type: 'triangle', vol: 0.28, delay: i * 0.11 })); };
  P.highScore = function () { [659, 784, 988, 1318, 1568, 1318, 1568, 1976].forEach((f, i) => this.tone({ f0: f, dur: 0.3, type: 'square', vol: 0.16, delay: i * 0.12 })); };
  P.start = function () { [392, 523, 659, 784].forEach((f, i) => this.tone({ f0: f, dur: 0.18, type: 'triangle', vol: 0.25, delay: i * 0.07 })); };

  root.ArcadeAudio = ArcadeAudio;
})(typeof window !== 'undefined' ? window : globalThis);
