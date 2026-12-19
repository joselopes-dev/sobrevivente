import { WeatherType } from './types';

export class AmazonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private unlocked = false;
  private enabled = true;
  private musicVol = 0.45;
  private sfxVol = 0.75;
  private birdTimer = 0;
  private chordTimer = 0;
  private chordIdx = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private rotorOsc: OscillatorNode | null = null;
  private rotorGain: GainNode | null = null;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.9 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.55;
      this.ambientGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol * 0.45;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      // Shared white noise buffer
      const length = this.ctx.sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Wind / insect canopy bed
      this.windGain = this.createNoiseLoop(420, 0.9, 0.08, 'bandpass');
      // River rushing water bed
      this.riverGain = this.createNoiseLoop(680, 0.6, 0.0, 'lowpass');
      // Rain patter bed
      this.rainGain = this.createNoiseLoop(2400, 0.45, 0.0, 'bandpass');

      this.unlocked = true;
    } catch {
      // ignore Web Audio failure
    }
  }

  private createNoiseLoop(freq: number, q: number, initGain: number, type: BiquadFilterType): GainNode | null {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.value = initGain;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    src.start();
    return gain;
  }

  public setSettings(enabled: boolean, musicVol: number, sfxVol: number): void {
    this.enabled = enabled;
    this.musicVol = musicVol;
    this.sfxVol = sfxVol;
    if (!this.ctx) return;
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(enabled ? 0.9 : 0, this.ctx.currentTime, 0.08);
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(musicVol * 0.45, this.ctx.currentTime, 0.08);
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(sfxVol, this.ctx.currentTime, 0.08);
  }

  public updateAmbience(dt: number, weather: WeatherType, riverProximity: number, isPlaying: boolean): void {
    if (!this.ctx || !this.enabled || !this.unlocked) return;
    const now = this.ctx.currentTime;

    const targetRain = weather === 'storm' ? 0.32 : weather === 'rain' ? 0.18 : 0.0;
    const targetWind = weather === 'storm' ? 0.22 : 0.07;
    const targetRiver = Math.min(0.28, riverProximity * 0.26);

    this.rainGain?.gain.setTargetAtTime(targetRain, now, 0.6);
    this.windGain?.gain.setTargetAtTime(targetWind, now, 0.6);
    this.riverGain?.gain.setTargetAtTime(targetRiver, now, 0.4);

    // Ambient rainforest birds
    if (isPlaying && weather !== 'storm') {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = 3.5 + Math.random() * 6.5;
        this.playBirdCall();
      }
    }

    // Gentle cinematic atmospheric chord pad
    this.chordTimer -= dt;
    if (this.chordTimer <= 0) {
      this.chordTimer = 8.5;
      this.playAmbientChord();
    }
  }

  private playAmbientChord(): void {
    if (!this.ctx || !this.musicGain || !this.enabled) return;
    const chords = [
      [146.83, 220.0, 261.63, 329.63], // Dm7
      [130.81, 196.0, 246.94, 293.66], // Cmaj7
      [110.0, 164.81, 196.0, 261.63],  // Am7
      [116.54, 174.61, 220.0, 293.66], // Bbmaj7
    ];
    const chord = chords[this.chordIdx % chords.length];
    this.chordIdx++;
    const now = this.ctx.currentTime;
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.06, now + 2.5);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 9.2);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 9.5);
    });
  }

  private playBirdCall(): void {
    if (!this.ctx || !this.ambientGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const base = 1100 + Math.random() * 1400;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.35), now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playFootstep(surface: 'forest' | 'water' | 'wood'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = surface === 'water' ? 950 : surface === 'wood' ? 320 : 240 + Math.random() * 120;
    filter.Q.value = surface === 'water' ? 0.9 : 1.4;
    const g = this.ctx.createGain();
    const vol = surface === 'water' ? 0.14 : 0.09;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (surface === 'water' ? 0.18 : 0.08));
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, 0.2);
  }

  public playGather(): void {
    this.playTone(440, 660, 0.12, 'triangle', 0.14);
  }

  public playCraft(): void {
    this.playTone(300, 480, 0.16, 'square', 0.09);
    setTimeout(() => this.playTone(480, 720, 0.18, 'triangle', 0.13), 100);
  }

  public playSwing(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(220, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(now, 0, 0.22);
  }

  public playBow(): void {
    this.playTone(260, 95, 0.18, 'sawtooth', 0.12);
  }

  public playHurt(): void {
    this.playTone(170, 72, 0.24, 'sawtooth', 0.2);
  }

  public playGrowl(): void {
    if (!this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.linearRampToValueAtTime(62, now + 0.55);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(f); f.connect(g); g.connect(this.sfxGain);
    osc.start(now); osc.stop(now + 0.68);
  }

  public playThunder(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || !this.enabled) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(280, now);
    f.frequency.exponentialRampToValueAtTime(55, now + 1.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(now, 0, 2.3);
  }

  public playMythCue(): void {
    if (!this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Echoing eerie Curupira-style whistle + low boom
    [0, 0.42].forEach((offset, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880 - i * 90, now + offset);
      osc.frequency.exponentialRampToValueAtTime(1480 - i * 160, now + offset + 0.35);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(0.12 - i * 0.04, now + offset + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.65);
      osc.connect(g); g.connect(this.sfxGain);
      osc.start(now + offset); osc.stop(now + offset + 0.7);
    });
    this.playTone(68, 42, 1.4, 'triangle', 0.25);
  }

  public playObjective(): void {
    this.playTone(523.25, 659.25, 0.2, 'triangle', 0.14);
    setTimeout(() => this.playTone(659.25, 783.99, 0.32, 'triangle', 0.16), 120);
  }

  public playChapterComplete(): void {
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.005, 0.55, 'triangle', 0.16), idx * 140);
    });
  }

  public setHelicopterActive(active: boolean): void {
    if (!this.ctx || !this.sfxGain || !this.enabled) return;
    if (active && !this.rotorOsc) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 18;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 95;
      const g = this.ctx.createGain();
      g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.22, this.ctx.currentTime + 1.5);
      osc.connect(f); f.connect(g); g.connect(this.sfxGain);
      osc.start();
      this.rotorOsc = osc;
      this.rotorGain = g;
    } else if (!active && this.rotorOsc) {
      try {
        this.rotorGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        this.rotorOsc.stop(this.ctx.currentTime + 0.5);
      } catch {
        // ignore
      }
      this.rotorOsc = null;
      this.rotorGain = null;
    }
  }

  private playTone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.sfxGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(now); osc.stop(now + dur + 0.04);
  }

  public dispose(): void {
    this.setHelicopterActive(false);
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
