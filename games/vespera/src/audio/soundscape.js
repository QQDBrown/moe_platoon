/**
 * Procedural Web Audio Cosmic Ambient Soundscape
 * Generates solemn epoch-reactive harmonic drones, warm hull-wind resonance,
 * crystalline chimes, dispatch cello swells, and minimalist tactile UI clicks.
 */
export class Soundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.droneOscs = [];
    this.muted = false;
    this.initialized = false;
    this.currentChord = [73.42, 110.0, 164.81, 185.0];
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.master.connect(this.ctx.destination);

    // Subtle warm master low-pass to keep the sound cavernous & non-fatiguing
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.setValueAtTime(720, this.ctx.currentTime);
    this.filter.Q.setValueAtTime(0.7, this.ctx.currentTime);
    this.filter.connect(this.master);

    // Slow breathing LFO modulating filter cutoff
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.065;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(this.filter.frequency);
    lfo.start();

    // 4-voice layered harmonic drone (detuned sine + soft triangle)
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.24;
    this.droneGain.connect(this.filter);

    this.currentChord.forEach((freq, i) => {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      const voiceGain = this.ctx.createGain();

      oscA.type = i === 0 ? 'sine' : 'triangle';
      oscB.type = 'sine';
      oscA.frequency.value = freq;
      oscB.frequency.value = freq * (1 + (i % 2 === 0 ? 0.0035 : -0.003));

      voiceGain.gain.value = i === 0 ? 0.34 : i === 1 ? 0.24 : 0.14;
      oscA.connect(voiceGain);
      oscB.connect(voiceGain);
      voiceGain.connect(this.droneGain);

      oscA.start();
      oscB.start();
      this.droneOscs.push({ oscA, oscB });
    });

    // Warm filtered brown-noise hull breath
    const bufSize = this.ctx.sampleRate * 4;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.6;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 120;
    noiseFilter.Q.value = 0.9;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.09;

    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.master);
    noiseSrc.start();

    this.initialized = true;
    this._applyMute();
  }

  _applyMute() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0.0001 : 0.42;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(target, now, 0.45);
  }

  toggleMute() {
    if (!this.initialized) {
      this.muted = false;
      this.init();
      return !this.muted;
    }
    this.muted = !this.muted;
    this._applyMute();
    return !this.muted;
  }

  isEnabled() {
    return this.initialized && !this.muted;
  }

  setEpochChord(chordFreqs) {
    if (!chordFreqs || chordFreqs.length < 4) return;
    this.currentChord = chordFreqs;
    if (!this.initialized || !this.ctx) return;

    const now = this.ctx.currentTime;
    this.droneOscs.forEach((pair, i) => {
      const f = chordFreqs[i] || chordFreqs[0];
      pair.oscA.frequency.setTargetAtTime(f, now, 2.6);
      pair.oscB.frequency.setTargetAtTime(f * (1 + (i % 2 === 0 ? 0.0035 : -0.003)), now, 2.6);
    });
  }

  playClick(pitch = 680) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.6, now + 0.045);

    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playChime(freq = 523.25, duration = 2.6) {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.002, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    osc2.connect(g);
    g.connect(this.master);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.1);
    osc2.stop(now + duration + 0.1);
  }

  playDispatchSwell() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const root = (this.currentChord[1] || 110) * 2;
    this.playChime(root, 3.2);
    setTimeout(() => this.playChime(root * 1.5, 3.6), 210);
  }

  playEpochFanfare() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const c = this.currentChord;
    this.playChime(c[0] * 2, 4.2);
    setTimeout(() => this.playChime(c[1] * 2, 4.4), 280);
    setTimeout(() => this.playChime(c[2] * 2, 4.8), 620);
  }

  playProbePing() {
    if (!this.initialized || this.muted || !this.ctx) return;
    this.playChime(880, 1.9);
    setTimeout(() => this.playChime(1318.5, 2.2), 180);
  }
}
