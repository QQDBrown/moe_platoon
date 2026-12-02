// Pure Web Audio API procedural cyber-samurai SFX + darksynth taiko pulse

const IN_SEN_HZ = [293.66, 311.13, 392.0, 440.0, 523.25, 587.33, 622.25, 783.99];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicEnabled = true;
    this.xpNoteIndex = 0;
    this.noiseBuffer = null;
    this.beatTimer = 0;
    this.beatStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.34;
      this.master.connect(this.ctx.destination);
      this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _createNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = sr * 0.5;
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.34, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  _ready() {
    return this.ctx && this.ctx.state === 'running' && !this.muted;
  }

  // Smooth plasma laser katana whoosh scaled by combo step!
  playKatanaSwing(slashType, overdrive = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 1. Filtered plasma noise whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startFreq =
      slashType === 'overhead' ? 1400 : slashType === 'spin' ? 1900 : slashType === 'iai' ? 2800 : 1700;
    const endFreq = slashType === 'overhead' ? 220 : 420;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + 0.18);
    filter.Q.value = 2.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(slashType === 'overhead' ? 0.42 : 0.28, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (slashType === 'spin' ? 0.24 : 0.18));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.26);

    // 2. Laser plasma hum sweep
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const baseHz = slashType === 'left' ? 520 : slashType === 'spin' ? 620 : slashType === 'iai' ? 840 : 460;
    osc.frequency.setValueAtTime(baseHz * (overdrive ? 1.25 : 1.0), now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.17);

    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.14, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(oGain);
    oGain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playKatanaHit(heavy = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 185 : 270, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (heavy ? 0.16 : 0.09));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.48 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.18 : 0.1));

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playDeflect() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Iconic shimmering metallic katana parry SHING!
    for (const freq of [1320, 1980, 2970]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.08, now + 0.22);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  playTurretShot(isRail = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = isRail ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isRail ? 1480 : 920 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(isRail ? 180 : 240, now + (isRail ? 0.11 : 0.055));

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isRail ? 0.16 : 0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isRail ? 0.12 : 0.06));

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playMissileLaunch() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playDash() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.16);
  }

  playOverdrive() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    for (const [i, hz] of [293.66, 440, 587.33, 880].entries()) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz, now + i * 0.04);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.04);
      osc.stop(now + 0.55);
    }
  }

  playEnemyDeath(big = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(big ? 160 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (big ? 0.34 : 0.14));

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(big ? 0.36 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (big ? 0.36 : 0.15));

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + (big ? 0.38 : 0.16));
  }

  playPlayerHurt() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playPickup(type = 'xp') {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const hz =
      type === 'hp'
        ? 659.25
        : type === 'od'
          ? 880
          : IN_SEN_HZ[this.xpNoteIndex++ % IN_SEN_HZ.length];

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.12, now + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playWaveClear() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Cyber-gong + heroic pentatonic chord!
    for (const [i, hz] of [146.83, 293.66, 440, 587.33].entries()) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(hz, now + i * 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(i === 0 ? 0.3 : 0.14, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.055);
      osc.stop(now + 0.9);
    }
  }

  // Subtle procedural darksynth bass + cyber-taiko pulse while battling!
  updateMusic(dt, activeCombat, overdrive) {
    if (!this._ready() || !this.musicEnabled || !activeCombat) return;
    const stepDur = overdrive ? 0.145 : 0.175;
    this.beatTimer += dt;
    if (this.beatTimer < stepDur) return;
    this.beatTimer -= stepDur;

    const step = this.beatStep++ % 16;
    const now = this.ctx.currentTime;

    // Cyber-taiko kick on 0, 4, 8, 12, 14
    if (step === 0 || step === 4 || step === 8 || step === 12 || step === 14) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(step === 0 || step === 8 ? 0.16 : 0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    // Driving darksynth In-Sen bassline (D2 / Eb2 / C2 / A1)
    const bassPattern = [73.42, 0, 73.42, 77.78, 73.42, 0, 98.0, 0, 73.42, 0, 65.41, 0, 77.78, 73.42, 55.0, 0];
    const hz = bassPattern[step];
    if (hz > 0) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(hz, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(overdrive ? 680 : 420, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + stepDur * 0.85);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + stepDur * 0.9);
    }
  }
}
