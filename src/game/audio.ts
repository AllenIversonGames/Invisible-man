import type { SurfaceType } from './types';

/**
 * Procedural Web Audio synthesizer with real-time slow-motion pitch & filter warping.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private masterFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicStarted = false;
  private carDrone: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private rainNode: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wireHum: { osc: OscillatorNode; gain: GainNode } | null = null;
  private musicVol = 0.55;
  private sfxVol = 0.78;
  private timeScale = 1.0;
  private tunnelMuffled = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterFilter = this.ctx.createBiquadFilter();
      this.masterFilter.type = 'lowpass';
      this.masterFilter.frequency.value = 18000;
      this.masterFilter.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.masterFilter);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol * 0.4;
      this.musicGain.connect(this.masterGain);

      this.noiseBuffer = this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setVolumes(music: number, sfx: number): void {
    this.musicVol = music;
    this.sfxVol = sfx;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(music * 0.4, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
    }
  }

  public setTunnelMuffle(active: boolean): void {
    if (this.tunnelMuffled === active) return;
    this.tunnelMuffled = active;
    this.applyFilterCutoff();
  }

  private applyFilterCutoff(): void {
    if (!this.ctx || !this.masterFilter) return;
    const now = this.ctx.currentTime;
    const slowCutoff = this.timeScale < 0.9 ? 650 + this.timeScale * 1200 : 18000;
    const targetCutoff = this.tunnelMuffled ? Math.min(slowCutoff, 980) : slowCutoff;
    this.masterFilter.frequency.setTargetAtTime(targetCutoff, now, 0.14);
  }

  public setTimeScale(scale: number): void {
    this.timeScale = scale;
    if (!this.ctx || !this.masterFilter) return;
    const now = this.ctx.currentTime;
    this.applyFilterCutoff();
    if (this.carDrone) {
      this.carDrone.osc.frequency.setTargetAtTime(34 + scale * 22, now, 0.08);
    }
  }

  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public startMusic(): void {
    this.unlock();
    if (!this.ctx || !this.musicGain || this.musicStarted) return;
    this.musicStarted = true;

    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ];
    const bassLine = [87.31, 82.41, 73.42, 65.41];
    const arpNotes = [
      [349.23, 440.0, 523.25, 659.25],
      [329.63, 392.0, 493.88, 587.33],
      [293.66, 349.23, 440.0, 523.25],
      [261.63, 329.63, 392.0, 493.88],
    ];

    const playStep = () => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const pitchShift = 0.72 + this.timeScale * 0.28;
      const stepInBar = this.musicStep % 8;
      const bar = Math.floor(this.musicStep / 8) % chords.length;

      if (stepInBar === 0) {
        for (const freq of chords[bar]) {
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq * pitchShift, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(720, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(0.048, now + 0.5);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 3.1);
        }
        const bass = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        const bFilter = this.ctx.createBiquadFilter();
        bass.type = 'sawtooth';
        bass.frequency.setValueAtTime(bassLine[bar] * pitchShift, now);
        bFilter.type = 'lowpass';
        bFilter.frequency.setValueAtTime(220, now);
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.11, now + 0.08);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + 2.6);
        bass.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.musicGain);
        bass.start(now);
        bass.stop(now + 2.7);
      }

      if (stepInBar % 2 === 0 || stepInBar === 7) {
        const noteIdx = (stepInBar + bar) % arpNotes[bar].length;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(arpNotes[bar][noteIdx] * pitchShift, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.85);
      }

      if (stepInBar === 0 || stepInBar === 4) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(112 * pitchShift, now);
        kick.frequency.exponentialRampToValueAtTime(36, now + 0.14);
        kGain.gain.setValueAtTime(0.11, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        kick.connect(kGain);
        kGain.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.24);
      }

      this.musicStep++;
    };

    playStep();
    this.musicTimer = window.setInterval(playStep, 360);
  }

  public setCarAmbient(active: boolean, intensity = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (active) {
      if (!this.carDrone) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 56;
        filter.type = 'lowpass';
        filter.frequency.value = 145;
        gain.gain.value = 0.001;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        this.carDrone = { osc, gain, filter };
      }
      this.carDrone.gain.gain.setTargetAtTime(0.1 * intensity, now, 0.2);
    } else if (this.carDrone) {
      this.carDrone.gain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
  }

  public setRainAmbient(active: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (active) {
      if (!this.rainNode) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.55;
        const gain = this.ctx.createGain();
        gain.gain.value = 0.0001;
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        src.start();
        this.rainNode = { src, gain };
      }
      this.rainNode.gain.gain.setTargetAtTime(0.09, now, 0.3);
    } else if (this.rainNode) {
      this.rainNode.gain.gain.setTargetAtTime(0.0001, now, 0.3);
    }
  }

  public setWireGrind(active: boolean, speedNorm = 0.6): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    if (active) {
      if (!this.wireHum) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = 210;
        gain.gain.value = 0.0001;
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        this.wireHum = { osc, gain };
      }
      this.wireHum.osc.frequency.setTargetAtTime((185 + speedNorm * 165) * (0.7 + this.timeScale * 0.3), now, 0.06);
      this.wireHum.gain.gain.setTargetAtTime(0.075, now, 0.04);
    } else if (this.wireHum) {
      this.wireHum.gain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
  }

  public playPhoneDie(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [660, 495, 330].forEach((f, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.16);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playSlowMoToggle(entering: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 320 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 95 : 280, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playRoofThud(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Deep metallic car roof stomp!
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.2, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      src.start(now, 0, 0.22);
    }
  }

  public playFootstep(surface: SurfaceType, intensity = 0.7): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const p = 0.65 + this.timeScale * 0.35;

    if (surface === 'wire') {
      const osc = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((740 + Math.random() * 280) * p, now);
      osc.frequency.exponentialRampToValueAtTime(300 * p, now + 0.055);
      oGain.gain.setValueAtTime(0.075 * intensity, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(oGain);
      oGain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    if (surface === 'car' || surface === 'metal' || surface === 'fence') {
      filter.type = 'bandpass';
      filter.frequency.value = (surface === 'car' ? 520 : 1200) * p;
      filter.Q.value = 2.4;
      gain.gain.setValueAtTime(0.14 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (surface === 'wood') {
      filter.type = 'bandpass';
      filter.frequency.value = 420 * p;
      gain.gain.setValueAtTime(0.13 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 600 * p;
      gain.gain.setValueAtTime(0.12 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    }
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.6, 0.1);
  }

  public playJump(isDouble = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const p = 0.68 + this.timeScale * 0.32;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isDouble ? 'sine' : 'triangle';
    const base = (isDouble ? 290 : 155) * p;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.15, now + 0.13);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playVault(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, 0.1, 0.22);
  }

  public playSlide(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.3, 0.36);
  }

  public playLand(surface: SurfaceType, impact: number): void {
    if (!this.ctx || !this.sfxGain) return;
    if (surface === 'car') {
      this.playRoofThud();
      return;
    }
    const now = this.ctx.currentTime;
    const strength = Math.min(1, Math.max(0.25, impact / 16));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    gain.gain.setValueAtTime(0.22 * strength, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCollectible(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(n * (0.78 + this.timeScale * 0.22), t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playStageShift(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [329.63, 440, 554.37, 659.25].forEach((n, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicStarted = false;
    try {
      this.carDrone?.osc.stop();
      this.rainNode?.src.stop();
      this.wireHum?.osc.stop();
    } catch {
      // ignore
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
