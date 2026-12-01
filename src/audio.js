/**
 * Procedural Web Audio Synthesizer — heavier armored engine rumble per tank class,
 * punchy cannon variations (Normal / Sakura Mega-HE / Frost Rail-Shot),
 * ability activation chimes, and drift overheat alert!
 */
export class TankAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.noiseBuffer = null;

    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.turretOsc = null;
    this.turretGain = null;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.42;
    this.masterGain.connect(this.ctx.destination);

    const len = this.ctx.sampleRate * 1.5;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 125;
    this.engineFilter.Q.value = 2.6;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.04;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc1.type = 'sawtooth';
    this.engineOsc1.frequency.value = 38;

    this.engineOsc2 = this.ctx.createOscillator();
    this.engineOsc2.type = 'triangle';
    this.engineOsc2.frequency.value = 76;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    this.turretOsc = this.ctx.createOscillator();
    this.turretOsc.type = 'sine';
    this.turretOsc.frequency.value = 205;
    this.turretGain = this.ctx.createGain();
    this.turretGain.gain.value = 0.0001;
    this.turretOsc.connect(this.turretGain);
    this.turretGain.connect(this.masterGain);
    this.turretOsc.start();

    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  updateContinuous({ speedNorm = 0, throttle = 0, isDrifting = false, turretVel = 0, basePitch = 40 }) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const rev = Math.min(1.5, speedNorm * 0.72 + Math.abs(throttle) * 0.48 + (isDrifting ? 0.52 : 0));
    const freq = basePitch + rev * (basePitch * 0.92);
    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.07);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.97, now, 0.07);
    this.engineFilter.frequency.setTargetAtTime(110 + rev * 210, now, 0.07);
    this.engineGain.gain.setTargetAtTime(0.038 + rev * 0.068, now, 0.07);

    const tSpeed = Math.min(1, Math.abs(turretVel) * 0.45);
    this.turretOsc.frequency.setTargetAtTime(175 + tSpeed * 105, now, 0.05);
    this.turretGain.gain.setTargetAtTime(tSpeed * 0.022, now, 0.05);
  }

  playCannonFire(variant = 'normal', heavyFactor = 1.0) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass punch (deeper & thunderous for Tiger I / Mega-HE!)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    const startHz = variant === 'rail' ? 280 : variant === 'mega_he' ? 120 : 148 / Math.sqrt(heavyFactor);
    const endHz = variant === 'rail' ? 54 : 28;
    sub.frequency.setValueAtTime(startHz, now);
    sub.frequency.exponentialRampToValueAtTime(endHz, now + 0.30);
    subGain.gain.setValueAtTime(variant === 'mega_he' ? 1.05 : 0.88, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.40);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.42);

    // 2. Blast crack noise
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(variant === 'rail' ? 1650 : 840, now);
    filter.frequency.exponentialRampToValueAtTime(150, now + 0.32);
    filter.Q.value = variant === 'rail' ? 1.6 : 0.8;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.95, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.38);

    // 3. Frost Rail-Shot hyper-sonic crystalline zip!
    if (variant === 'rail') {
      const zip = this.ctx.createOscillator();
      const zg = this.ctx.createGain();
      zip.type = 'sawtooth';
      zip.frequency.setValueAtTime(1800, now);
      zip.frequency.exponentialRampToValueAtTime(320, now + 0.25);
      zg.gain.setValueAtTime(0.22, now);
      zg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      zip.connect(zg);
      zg.connect(this.masterGain);
      zip.start(now);
      zip.stop(now + 0.28);
    }

    // 4. Satisfying metallic shell-breech clink
    const clink = this.ctx.createOscillator();
    const clinkGain = this.ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(1620, now + 0.16);
    clink.frequency.exponentialRampToValueAtTime(1180, now + 0.29);
    clinkGain.gain.setValueAtTime(0.001, now);
    clinkGain.gain.setValueAtTime(0.11, now + 0.16);
    clinkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    clink.connect(clinkGain);
    clinkGain.connect(this.masterGain);
    clink.start(now + 0.15);
    clink.stop(now + 0.32);
  }

  playImpact(isTarget = false, mega = false) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'triangle';
    boom.frequency.setValueAtTime(mega ? 95 : 118, now);
    boom.frequency.exponentialRampToValueAtTime(24, now + (mega ? 0.44 : 0.28));
    bGain.gain.setValueAtTime(mega ? 0.85 : 0.55, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + (mega ? 0.48 : 0.32));
    boom.connect(bGain);
    bGain.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + (mega ? 0.50 : 0.34));

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(mega ? 920 : 680, now);
    lpf.frequency.exponentialRampToValueAtTime(110, now + (mega ? 0.42 : 0.26));
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(mega ? 0.72 : 0.48, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + (mega ? 0.45 : 0.28));
    noise.connect(lpf);
    lpf.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + (mega ? 0.47 : 0.3));

    if (isTarget) {
      const notes = [659.25, 880.0, 1174.66];
      notes.forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const t0 = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.18, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.28);
      });
    }
  }

  playAbilityActivate() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.16, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
  }

  playDriftBoost() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(280, now);
    bpf.frequency.exponentialRampToValueAtTime(980, now + 0.16);
    bpf.Q.value = 2.0;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(bpf);
    bpf.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.24);
  }

  playOverheatBeep() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.setValueAtTime(260, now + 0.08);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.20);
  }

  playArmorClank() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.20);
  }

  playPlayerHit() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playRepairPickup() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t0 = now + i * 0.05;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.16, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playLockAcquire(locked = true) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(locked ? 820 : 480, now);
    osc.frequency.setValueAtTime(locked ? 1240 : 320, now + 0.045);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playCommendation() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.065;
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.16, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.30);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.32);
    });
  }

  playBugScreech(isBoss = false) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBoss ? 190 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 82 : 240, now + (isBoss ? 0.65 : 0.34));

    lfo.frequency.setValueAtTime(isBoss ? 22 : 38, now);
    lfoGain.gain.setValueAtTime(isBoss ? 35 : 75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isBoss ? 0.16 : 0.08, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBoss ? 0.68 : 0.36));

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + (isBoss ? 0.70 : 0.38));
    lfo.stop(now + (isBoss ? 0.70 : 0.38));
  }

  playBurrowRumble(isBoss = false) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = isBoss ? 0.85 : 0.48;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(isBoss ? 190 : 260, now);
    lpf.frequency.exponentialRampToValueAtTime(65, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isBoss ? 0.32 : 0.18, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(lpf);
    lpf.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);
  }

  playAutoTurretShot() {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.93 + Math.random() * 0.14;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(95 * pitchJitter, now + 0.055);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.062);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.068);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(1650 * pitchJitter, now);
    bpf.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.10, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    noise.connect(bpf);
    bpf.connect(ng);
    ng.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.055);
  }
}
