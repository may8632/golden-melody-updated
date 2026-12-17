import type { MelodyNote } from '../data/songs';

export interface PlaybackTelemetry {
  isPlaying: boolean;
  progress: number;
  elapsedBeats: number;
  energy: number;
  currentMidi: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class MelodySynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private vocalGuide = true;
  private timers: number[] = [];
  private isPlaying = false;
  private playStartMs = 0;
  private totalDurationMs = 1;
  private totalBeats = 1;
  private currentBpm = 88;
  private currentEnergy = 0;
  private lastNoteTimeMs = 0;
  private currentMidi = 0;
  private onEndedCallback: (() => void) | null = null;
  private userGestureUnlocked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.userGestureUnlocked = true;
        if (this.ctx && this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
      };
      window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
      window.addEventListener('keydown', unlock, { capture: true, passive: true });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || !this.userGestureUnlocked) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx.state === 'running' ? this.ctx : null;
    } catch {
      return null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVocalGuide(enabled: boolean): void {
    this.vocalGuide = enabled;
  }

  public isVocalGuideEnabled(): boolean {
    return this.vocalGuide;
  }

  public stop(): void {
    for (const id of this.timers) {
      window.clearTimeout(id);
    }
    this.timers = [];
    this.isPlaying = false;
    this.currentEnergy = 0;
    this.currentMidi = 0;
  }

  public playSong(notes: MelodyNote[], bpm: number, onEnded?: () => void): void {
    this.stop();
    this.onEndedCallback = onEnded ?? null;

    const safeBpm = Math.max(40, bpm);
    const beatSec = 60 / safeBpm;
    let totalBeats = 0;
    for (const n of notes) totalBeats += n.beats;
    this.currentBpm = safeBpm;
    this.totalBeats = Math.max(1, totalBeats);
    this.totalDurationMs = Math.max(500, totalBeats * beatSec * 1000);
    this.playStartMs = performance.now();
    this.isPlaying = true;

    const ctx = this.ensureContext();
    const baseAudioTime = ctx ? ctx.currentTime + 0.06 : 0;

    let offsetSec = 0;
    notes.forEach((note, idx) => {
      const durSec = note.beats * beatSec;
      const delayMs = offsetSec * 1000;

      if (note.midi > 0) {
        // Schedule visual beat pulse in sync with note start
        const pulseTimer = window.setTimeout(() => {
          if (!this.isPlaying) return;
          this.currentEnergy = 0.75 + (idx % 3) * 0.08;
          this.lastNoteTimeMs = performance.now();
          this.currentMidi = note.midi;
        }, delayMs);
        this.timers.push(pulseTimer);

        if (ctx && this.masterGain) {
          const leadPeak = this.vocalGuide ? 0.28 : 0.07;
          this.scheduleWarmLeadNote(ctx, this.masterGain, note.midi, baseAudioTime + offsetSec, durSec, leadPeak);
          if (idx % 2 === 0) {
            this.scheduleWarmBassNote(ctx, this.masterGain, note.midi - 24, baseAudioTime + offsetSec, durSec * 1.6);
            this.scheduleWarmBassNote(ctx, this.masterGain, note.midi - 17, baseAudioTime + offsetSec, durSec * 1.2, 0.08);
          }
        }
      }

      offsetSec += durSec;
    });

    const endTimer = window.setTimeout(() => {
      this.isPlaying = false;
      this.currentEnergy = 0;
      this.currentMidi = 0;
      this.onEndedCallback?.();
    }, this.totalDurationMs + 120);
    this.timers.push(endTimer);
  }

  private scheduleWarmLeadNote(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    startTime: number,
    durSec: number,
    peak = 0.28,
  ): void {
    const freq = midiToFreq(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Warm electric vibraphone / vintage organ blend
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, startTime);
    filter.frequency.exponentialRampToValueAtTime(950, startTime + Math.max(0.12, durSec));

    const attack = 0.025;
    const release = Math.min(0.24, durSec * 0.45);
    const endTime = startTime + durSec;

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(peak * 0.55, Math.max(startTime + attack + 0.02, endTime - release));
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime + 0.06);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(endTime + 0.08);
    osc2.stop(endTime + 0.08);
  }

  private scheduleWarmBassNote(
    ctx: AudioContext,
    dest: AudioNode,
    midi: number,
    startTime: number,
    durSec: number,
    peak = 0.14,
  ): void {
    const clampedMidi = Math.max(40, Math.min(64, midi));
    const freq = midiToFreq(clampedMidi);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.2, durSec));

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + Math.max(0.25, durSec) + 0.04);
  }

  public playNeedleDrop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.07);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playCorrectFanfare(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const notes = [72, 76, 79, 81, 84];
    const now = ctx.currentTime;
    notes.forEach((m, i) => {
      this.scheduleWarmLeadNote(ctx, this.masterGain!, m, now + i * 0.08, 0.34);
    });
  }

  public playGentleMiss(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    this.scheduleWarmLeadNote(ctx, this.masterGain, 64, now, 0.16);
    this.scheduleWarmLeadNote(ctx, this.masterGain, 62, now + 0.12, 0.24);
  }

  public playUiTap(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.04);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public getTelemetry(): PlaybackTelemetry {
    if (!this.isPlaying) {
      return { isPlaying: false, progress: 0, elapsedBeats: 0, energy: 0, currentMidi: 0 };
    }
    const now = performance.now();
    const elapsed = now - this.playStartMs;
    const progress = Math.min(1, Math.max(0, elapsed / this.totalDurationMs));
    const elapsedBeats = Math.min(this.totalBeats, (elapsed / 1000) * (this.currentBpm / 60));
    const sinceNote = (now - this.lastNoteTimeMs) / 1000;
    const decayedEnergy = Math.max(0.18, this.currentEnergy * Math.exp(-sinceNote * 4.5));
    return {
      isPlaying: true,
      progress,
      elapsedBeats,
      energy: decayedEnergy,
      currentMidi: this.currentMidi,
    };
  }
}

export const melodySynth = new MelodySynthEngine();
