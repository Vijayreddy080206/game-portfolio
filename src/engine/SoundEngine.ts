import type { DriveSurfaceType } from './inputState';
import type { TimeOfDay, VehicleType } from '../store/useWorldStore';

interface AmbientChord {
  padFreqs: number[];
  arpFreqs: number[];
}

// Warm lo-fi Chill Progression: Fmaj9 -> Em7 -> Dm9 -> Cmaj9
const CHILL_CHORDS: AmbientChord[] = [
  { padFreqs: [174.61, 220.0, 261.63, 329.63], arpFreqs: [349.23, 440.0, 523.25, 659.25] },
  { padFreqs: [164.81, 196.0, 246.94, 293.66], arpFreqs: [329.63, 392.0, 493.88, 587.33] },
  { padFreqs: [146.83, 174.61, 220.0, 329.63], arpFreqs: [293.66, 349.23, 440.0, 659.25] },
  { padFreqs: [130.81, 196.0, 246.94, 293.66], arpFreqs: [261.63, 392.0, 493.88, 587.33] },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Vehicle engine + surface busses
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;

  // Nature ambience busses
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private streamFilter: BiquadFilterNode | null = null;
  private streamGain: GainNode | null = null;

  private muted = false;
  private musicEnabled = true;
  private sfxEnabled = true;
  private tabHidden = false;
  private unlocked = false;
  private lifecycleBound = false;
  private currentTimeOfDay: TimeOfDay = 'day';

  private musicIntervalId: number | null = null;
  private natureIntervalId: number | null = null;
  private musicStep = 0;

  private lastPopMs = 0;
  private lastBoingMs = 0;
  private lastBoostMs = 0;
  private lastThudMs = 0;
  private lastHornMs = 0;
  private lastRampMs = 0;
  private lastPinMs = 0;
  private lastSplashMs = 0;

  private bindTabLifecycle() {
    if (this.lifecycleBound || typeof document === 'undefined') return;
    this.lifecycleBound = true;

    const handleVisibility = () => {
      if (document.hidden) {
        this.suspendForBackground();
      } else {
        this.resumeFromBackground();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', () => this.suspendForBackground());
    window.addEventListener('focus', () => {
      if (!document.hidden) {
        this.resumeFromBackground();
      }
    });
    window.addEventListener('pagehide', () => this.suspendForBackground());
  }

  public suspendForBackground() {
    this.tabHidden = true;
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    try {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0, now + 0.035);
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, now, 0.015);
      }
      if (this.surfaceGain) {
        this.surfaceGain.gain.setTargetAtTime(0, now, 0.015);
      }
      if (this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } catch {
      // Ignore WebAudio state edge cases cleanly
    }
  }

  public resumeFromBackground() {
    this.tabHidden = document.hidden;
    if (this.tabHidden || !this.ctx || !this.masterGain) return;
    try {
      const targetMaster = this.muted ? 0 : 0.42;
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (!this.ctx || !this.masterGain || this.tabHidden || document.hidden) return;
          const t = this.ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(t);
          this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, t);
          this.masterGain.gain.linearRampToValueAtTime(targetMaster, t + 0.12);
        });
      } else {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.06);
      }
    } catch {
      // Ignore WebAudio state edge cases cleanly
    }
  }

  public isAudioActiveAndAudible(): boolean {
    return (
      this.unlocked &&
      !this.tabHidden &&
      !this.muted &&
      this.ctx !== null &&
      this.ctx.state === 'running'
    );
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Warm pink-ish noise
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.09) * 0.5;
    }
    return buf;
  }

  public unlock() {
    this.bindTabLifecycle();
    if (typeof document !== 'undefined' && document.hidden) return;

    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) {
        this.resumeFromBackground();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);

      const mGain = ctx.createGain();
      mGain.gain.value = this.musicEnabled ? 0.28 : 0;
      mGain.connect(master);

      const aGain = ctx.createGain();
      aGain.gain.value = this.sfxEnabled ? 0.36 : 0;
      aGain.connect(master);

      const sGain = ctx.createGain();
      sGain.gain.value = this.sfxEnabled ? 0.95 : 0;
      sGain.connect(master);

      // 1. Engine Synth Chain (Ducati vs F1 dual oscillator + filter)
      const engineFilt = ctx.createBiquadFilter();
      engineFilt.type = 'lowpass';
      engineFilt.frequency.value = 180;
      engineFilt.Q.value = 1.3;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 54;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 108;

      osc1.connect(engineFilt);
      osc2.connect(engineFilt);
      engineFilt.connect(engGain);
      engGain.connect(sGain);
      osc1.start();
      osc2.start();

      // 2. Shared Noise Loops for Surface Tire Layer, Wind Breeze & Stream Murmur
      const noiseBuf = this.createNoiseBuffer(ctx, 3.2);

      const surfSrc = ctx.createBufferSource();
      surfSrc.buffer = noiseBuf;
      surfSrc.loop = true;
      const surfFilt = ctx.createBiquadFilter();
      surfFilt.type = 'bandpass';
      surfFilt.frequency.value = 260;
      surfFilt.Q.value = 1.0;
      const surfGainNode = ctx.createGain();
      surfGainNode.gain.value = 0;
      surfSrc.connect(surfFilt);
      surfFilt.connect(surfGainNode);
      surfGainNode.connect(sGain);
      surfSrc.start();

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilt = ctx.createBiquadFilter();
      windFilt.type = 'bandpass';
      windFilt.frequency.value = 420;
      windFilt.Q.value = 0.7;
      const windGainNode = ctx.createGain();
      windGainNode.gain.value = 0.04;
      windSrc.connect(windFilt);
      windFilt.connect(windGainNode);
      windGainNode.connect(aGain);
      windSrc.start();

      const streamSrc = ctx.createBufferSource();
      streamSrc.buffer = noiseBuf;
      streamSrc.loop = true;
      const streamFilt = ctx.createBiquadFilter();
      streamFilt.type = 'bandpass';
      streamFilt.frequency.value = 720;
      streamFilt.Q.value = 0.85;
      const streamGainNode = ctx.createGain();
      streamGainNode.gain.value = 0;
      streamSrc.connect(streamFilt);
      streamFilt.connect(streamGainNode);
      streamGainNode.connect(aGain);
      streamSrc.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.musicGain = mGain;
      this.ambienceGain = aGain;
      this.sfxGain = sGain;
      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineFilter = engineFilt;
      this.engineGain = engGain;
      this.surfaceFilter = surfFilt;
      this.surfaceGain = surfGainNode;
      this.windFilter = windFilt;
      this.windGain = windGainNode;
      this.streamFilter = streamFilt;
      this.streamGain = streamGainNode;
      this.unlocked = true;

      if (ctx.state === 'suspended' && !document.hidden) {
        void ctx.resume();
      }

      this.startSchedulers();
    } catch {
      // Ignore Web Audio restriction errors cleanly
    }
  }

  private startSchedulers() {
    if (this.musicIntervalId === null) {
      this.musicIntervalId = window.setInterval(() => {
        this.tickChillMusic();
      }, 420);
    }
    if (this.natureIntervalId === null) {
      this.natureIntervalId = window.setInterval(() => {
        this.tickNatureEvent();
      }, 2600);
    }
  }

  private tickChillMusic() {
    if (
      !this.unlocked ||
      !this.ctx ||
      !this.musicGain ||
      this.muted ||
      !this.musicEnabled ||
      this.tabHidden ||
      document.hidden ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const step = this.musicStep++;
    const barStep = step % 8;
    const chordIdx = Math.floor((step / 8) % CHILL_CHORDS.length);
    const chord = CHILL_CHORDS[chordIdx];
    const now = this.ctx.currentTime;

    // On downbeat of bar: warm lush Rhodes-like chord + soft triangle pad swell
    if (barStep === 0) {
      chord.padFreqs.forEach((freq, idx) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(760, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.068, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.025, now + 1.8);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.25);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.musicGain);
        osc.start(now + idx * 0.028);
        osc.stop(now + 3.3);
      });
    }

    // Gentle plucked electric piano melody notes on relaxed lo-fi pattern
    if (barStep === 0 || barStep === 3 || barStep === 5 || barStep === 6) {
      const noteFreq = chord.arpFreqs[(barStep + chordIdx) % chord.arpFreqs.length];
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(noteFreq, now);

      filt.type = 'lowpass';
      filt.frequency.value = 1150;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.82);
    }
  }

  private tickNatureEvent() {
    if (
      !this.unlocked ||
      !this.ctx ||
      !this.ambienceGain ||
      this.muted ||
      !this.sfxEnabled ||
      this.tabHidden ||
      document.hidden ||
      this.ctx.state !== 'running'
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    if (this.windFilter && this.windGain) {
      const targetWindFreq = 320 + Math.sin(now * 0.4) * 140 + Math.random() * 80;
      this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.8);
      this.windGain.gain.setTargetAtTime(0.032 + Math.random() * 0.022, now, 0.8);
    }

    if (Math.random() > 0.68) return;

    if (this.currentTimeOfDay === 'night') {
      // Soft evening cricket pulses
      for (let i = 0; i < 3; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const start = now + i * 0.095;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3850 + i * 90, start);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.022, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.075);
        osc.connect(g);
        g.connect(this.ambienceGain);
        osc.start(start);
        osc.stop(start + 0.085);
      }
    } else {
      // Distant melodic tropical/countryside bird chirp
      const base = 1850 + Math.random() * 750;
      const chirps = Math.random() > 0.5 ? 2 : 3;
      for (let i = 0; i < chirps; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const start = now + i * 0.13;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * 1.38, start + 0.06);
        osc.frequency.exponentialRampToValueAtTime(base * 1.12, start + 0.1);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.028, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 0.105);
        osc.connect(g);
        g.connect(this.ambienceGain);
        osc.start(start);
        osc.stop(start + 0.115);
      }
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx && !this.tabHidden) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.42,
        this.ctx.currentTime,
        0.04,
      );
    }
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        enabled ? 0.28 : 0,
        this.ctx.currentTime,
        0.06,
      );
    }
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(enabled ? 0.95 : 0, now, 0.05);
      }
      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(enabled ? 0.36 : 0, now, 0.05);
      }
    }
  }

  public setTimeOfDay(tod: TimeOfDay) {
    this.currentTimeOfDay = tod;
  }

  public updateVehicleAudio(params: {
    speedKmh: number;
    isBoosting: boolean;
    vehicleType: VehicleType;
    surfaceType: DriveSurfaceType;
    distToWater: number;
    active: boolean;
  }) {
    if (
      !this.unlocked ||
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineFilter ||
      !this.engineGain ||
      this.tabHidden ||
      document.hidden
    ) {
      return;
    }

    const { speedKmh, isBoosting, vehicleType, surfaceType, distToWater, active } = params;
    const now = this.ctx.currentTime;

    // Spatial stream murmur scales smoothly near/inside river & lagoons
    if (this.streamGain && this.streamFilter) {
      const waterProx = Math.max(0, 1 - Math.min(28, distToWater) / 28);
      const targetStream =
        active && !this.muted && this.sfxEnabled ? waterProx * waterProx * 0.14 : 0;
      this.streamGain.gain.setTargetAtTime(targetStream, now, 0.12);
      this.streamFilter.frequency.setTargetAtTime(
        surfaceType === 'water' ? 980 : 680,
        now,
        0.1,
      );
    }

    if (!active || this.muted || !this.sfxEnabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      if (this.surfaceGain) this.surfaceGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const norm = Math.min(1, speedKmh / 140);
    const baseFreq = vehicleType === 'f1' ? 88 : 52;
    const pitchRange = vehicleType === 'f1' ? 175 : 86;
    const freq = baseFreq + norm * pitchRange + (isBoosting ? 24 : 0);

    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 1.98, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(
      140 + norm * 380 + (isBoosting ? 180 : 0),
      now,
      0.06,
    );

    const targetEngineGain = 0.028 + norm * 0.062 + (isBoosting ? 0.022 : 0);
    this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.06);

    // Surface-aware rolling / wading texture
    if (this.surfaceFilter && this.surfaceGain) {
      const speedNorm = Math.min(1, speedKmh / 90);
      let sFreq = 260;
      let sGain = speedNorm * 0.02;
      if (surfaceType === 'grass') {
        sFreq = 520;
        sGain = speedNorm * 0.045;
      } else if (surfaceType === 'bridge') {
        sFreq = 185;
        sGain = speedNorm * 0.052;
      } else if (surfaceType === 'water') {
        sFreq = 1040;
        sGain = speedNorm * 0.11 + 0.015;
      }
      this.surfaceFilter.frequency.setTargetAtTime(sFreq, now, 0.08);
      this.surfaceGain.gain.setTargetAtTime(speedKmh > 2 ? sGain : 0, now, 0.08);
    }
  }

  public playWaterSplash(intensity = 1) {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastSplashMs < 240) return;
    this.lastSplashMs = nowMs;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.24);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.24, 0.14 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playVoxelPop(intensity = 1) {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPopMs < 38) return;
    this.lastPopMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.09);

    gain.gain.setValueAtTime(Math.min(0.28, 0.11 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playObstacleThud(intensity = 1) {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastThudMs < 140) return;
    this.lastThudMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);

    gain.gain.setValueAtTime(Math.min(0.32, 0.16 * intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playHorn(vehicleType: VehicleType) {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastHornMs < 240) return;
    this.lastHornMs = nowMs;

    const now = this.ctx.currentTime;
    const freqs = vehicleType === 'f1' ? [523.25, 659.25] : [392.0, 493.88];
    freqs.forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);

      filter.type = 'lowpass';
      filter.frequency.value = 1150;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      gain.gain.setValueAtTime(0.11, now + 0.13);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  public playRampJump() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastRampMs < 350) return;
    this.lastRampMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playPinStrike() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastPinMs < 55) return;
    this.lastPinMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420 + Math.random() * 180, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.075);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playBoostWhoosh() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBoostMs < 350) return;
    this.lastBoostMs = nowMs;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.28);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.22);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playPitSwap() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [330, 440, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playVolleyballBoing() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBoingMs < 110) return;
    this.lastBoingMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playScoreChime() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playUiChime() {
    if (!this.isAudioActiveAndAudible() || !this.sfxEnabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(493.88, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.09);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const soundEngine = new SoundEngine();
