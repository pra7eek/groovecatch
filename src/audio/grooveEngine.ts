import { GROOVE_STYLES, computeSlotOffsetSec, mapDrumToCajon } from './patterns';
import { PercussionSynth } from './percussionSynth';
import { MicInputAnalyzer, type MicTelemetry, TempoTracker } from './tempoTracker';
import type {
  DrumVoice,
  GrooveIntensity,
  IntensityMode,
  KitId,
  SessionMode,
  StyleId,
  TempoEstimate,
  VoiceHitEvent,
  VoiceId,
} from './types';

export interface EngineSnapshot {
  mode: SessionMode;
  kit: KitId;
  styleId: StyleId;
  intensityMode: IntensityMode;
  activeIntensity: GrooveIntensity;
  autoAdaptGroove: boolean;
  bpm: number;
  swing: number;
  humanize: number;
  volume: number;
  micSensitivity: number;
  autoFills: boolean;
  dynamicFollow: boolean;
  tempoLocked: boolean;
  micActive: boolean;
  micError: string | null;
  bar: number;
  beat: number;
  slot: number;
  isFillBar: boolean;
  inputLevel: number;
  dynamicsFactor: number;
  tempoEstimate: TempoEstimate;
}

export interface EngineCallbacks {
  onSnapshot: (snapshot: EngineSnapshot) => void;
  onHit: (hit: VoiceHitEvent) => void;
}

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;
const LOCK_CONFIDENCE_THRESHOLD = 0.45;
const LOCK_MIN_ONSETS = 4;
const FALLBACK_LOCK_ONSETS = 6;
const FALLBACK_LOCK_CONFIDENCE = 0.3;
const BUILD_ENTER_THRESHOLD = 0.96;
const SUPPORT_RETURN_THRESHOLD = 0.78;

export class GrooveEngine {
  private ctx: AudioContext | null = null;
  private synth: PercussionSynth | null = null;
  private readonly tracker = new TempoTracker();
  private readonly mic = new MicInputAnalyzer(this.tracker);
  private schedulerId: number | null = null;
  private uiHitTimers: number[] = [];

  private mode: SessionMode = 'idle';
  private kit: KitId = 'drums';
  private styleId: StyleId = 'folk-pop';
  private intensityMode: IntensityMode = 'auto';
  private activeIntensity: GrooveIntensity = 'support';
  private autoAdaptGroove = true;
  private bpm = 104;
  private swing = GROOVE_STYLES['folk-pop'].defaultSwing;
  private humanize = 0.35;
  private volume = 0.82;
  private micSensitivity = 0.68;
  private autoFills = true;
  private dynamicFollow = true;
  private tempoLocked = false;
  private micActive = false;
  private micError: string | null = null;

  private bar = 0;
  private beat = 0;
  private slot = 0;
  private barStartTime = 0;
  private nextSlotIndex = 0;
  private currentBarIndex = 0;
  private inputLevel = 0;
  private dynamicsFactor = 0.86;
  private lastTelemetryEmit = 0;

  private readonly callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    this.tracker.setFallbackBpm(this.bpm);
  }

  public getSnapshot(): EngineSnapshot {
    const barInPhrase = this.bar % 4;
    return {
      mode: this.mode,
      kit: this.kit,
      styleId: this.styleId,
      intensityMode: this.intensityMode,
      activeIntensity: this.activeIntensity,
      autoAdaptGroove: this.autoAdaptGroove,
      bpm: Math.round(this.bpm),
      swing: this.swing,
      humanize: this.humanize,
      volume: this.volume,
      micSensitivity: this.micSensitivity,
      autoFills: this.autoFills,
      dynamicFollow: this.dynamicFollow,
      tempoLocked: this.tempoLocked,
      micActive: this.micActive,
      micError: this.micError,
      bar: this.bar + 1,
      beat: this.beat + 1,
      slot: this.slot,
      isFillBar: this.autoFills && barInPhrase === 3,
      inputLevel: this.inputLevel,
      dynamicsFactor: this.dynamicsFactor,
      tempoEstimate: this.tracker.getEstimate(),
    };
  }

  private ensureAudio(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.synth = new PercussionSynth(this.ctx, this.volume);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public async startListening(): Promise<void> {
    const ctx = this.ensureAudio();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    this.stopScheduler();
    this.tracker.reset();
    this.tracker.setFallbackBpm(this.bpm);
    this.mic.setSensitivity(this.micSensitivity);
    this.mode = 'listening';
    this.micError = null;
    this.emitSnapshot();

    try {
      await this.mic.start(ctx, (telemetry) => this.handleMicTelemetry(telemetry));
      this.micActive = true;
      this.emitSnapshot();
    } catch (err) {
      this.micActive = false;
      this.micError =
        err instanceof Error
          ? err.message
          : 'Microphone unavailable. Use Tap Tempo or Test Strum instead.';
      this.emitSnapshot();
    }
  }

  public startJamming(keepMicListening = false, alignDelaySec = 0.04): void {
    this.ensureAudio();
    if (!keepMicListening) {
      this.mic.stop();
      this.micActive = false;
    }
    this.mode = 'jamming';
    this.micError = null;
    this.syncIntensityImmediate();
    this.beginTransport(alignDelaySec);
    this.emitSnapshot();
  }

  public stop(): void {
    this.stopScheduler();
    this.mic.stop();
    this.micActive = false;
    this.mode = 'idle';
    this.bar = 0;
    this.beat = 0;
    this.slot = 0;
    this.inputLevel = 0;
    this.tracker.reset();
    this.emitSnapshot();
  }

  public setKit(kit: KitId): void {
    this.kit = kit;
    this.emitSnapshot();
  }

  public setStyle(styleId: StyleId): void {
    const prevMeter = GROOVE_STYLES[this.styleId].meter;
    const next = GROOVE_STYLES[styleId];
    this.styleId = styleId;
    this.swing = next.defaultSwing;
    if (this.mode === 'idle') {
      this.bpm = next.defaultBpm;
      this.tracker.setFallbackBpm(this.bpm);
    } else {
      const [minBpm, maxBpm] = next.bpmRange;
      this.bpm = Math.max(minBpm, Math.min(maxBpm, this.bpm));
      this.tracker.setFallbackBpm(this.bpm);
    }
    if (prevMeter !== next.meter && this.mode === 'jamming') {
      this.beginTransport(0.04);
    }
    this.emitSnapshot();
  }

  public setIntensityMode(mode: IntensityMode): void {
    this.intensityMode = mode;
    if (mode !== 'auto') {
      this.activeIntensity = mode;
    } else {
      this.syncIntensityImmediate();
    }
    this.emitSnapshot();
  }

  public setAutoAdaptGroove(enabled: boolean): void {
    this.autoAdaptGroove = enabled;
    this.emitSnapshot();
  }

  public setBpm(nextBpm: number): void {
    const [minBpm, maxBpm] = GROOVE_STYLES[this.styleId].bpmRange;
    this.bpm = Math.max(minBpm, Math.min(maxBpm, Math.round(nextBpm)));
    this.tracker.setFallbackBpm(this.bpm);
    this.emitSnapshot();
  }

  public setSwing(swing: number): void {
    this.swing = Math.max(0, Math.min(0.6, swing));
    this.emitSnapshot();
  }

  public setHumanize(humanize: number): void {
    this.humanize = Math.max(0, Math.min(1, humanize));
    this.emitSnapshot();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.synth?.setMasterVolume(this.volume);
    this.emitSnapshot();
  }

  public setMicSensitivity(sensitivity: number): void {
    this.micSensitivity = Math.max(0.15, Math.min(1, sensitivity));
    this.mic.setSensitivity(this.micSensitivity);
    this.emitSnapshot();
  }

  public setAutoFills(enabled: boolean): void {
    this.autoFills = enabled;
    this.emitSnapshot();
  }

  public setDynamicFollow(enabled: boolean): void {
    this.dynamicFollow = enabled;
    if (!enabled) {
      this.dynamicsFactor = 0.88;
    }
    this.emitSnapshot();
  }

  public setTempoLocked(locked: boolean): void {
    this.tempoLocked = locked;
    this.emitSnapshot();
  }

  /**
   * Registers a live tap or simulated acoustic strum to drive tempo, feel, and meter detection without a mic.
   */
  public registerLiveBeatInput(strength = 0.82): void {
    this.ensureAudio();
    const now = performance.now();
    const estimate = this.tracker.registerOnset(now, strength);
    this.inputLevel = Math.min(1, strength);
    if (this.dynamicFollow) {
      this.dynamicsFactor = Math.max(0.52, Math.min(1.18, 0.56 + strength * 0.58));
    }

    if (this.mode === 'idle') {
      if (estimate.onsetCount >= 3 && estimate.confidence >= 0.45) {
        this.applyTrackedBpm(estimate.bpm, true);
      }
      if (this.autoAdaptGroove) {
        this.adaptStyleFromEstimate(estimate);
      }
      this.emitSnapshot();
      return;
    }

    if (this.mode === 'listening') {
      if (estimate.onsetCount >= 3 && !this.tempoLocked) {
        this.applyTrackedBpm(estimate.bpm, true);
      }
      if (this.shouldLockAndJam(estimate)) {
        this.applyTrackedBpm(estimate.bpm, true);
        if (this.autoAdaptGroove) {
          this.adaptStyleFromEstimate(estimate);
        }
        const delaySec = this.computeNextBeatDelaySec(estimate, now);
        this.startJamming(this.micActive, delaySec);
        return;
      }
      this.emitSnapshot();
      return;
    }

    if (this.mode === 'jamming') {
      if (!this.tempoLocked && estimate.confidence >= 0.62) {
        this.applyTrackedBpm(estimate.bpm, false);
      }
      if (this.autoAdaptGroove) {
        this.adaptStyleFromEstimate(estimate);
      }
    }
    this.emitSnapshot();
  }

  public triggerPad(voice: DrumVoice, velocity = 0.86): void {
    const ctx = this.ensureAudio();
    const resolved: VoiceId = this.kit === 'cajon' ? mapDrumToCajon(voice) : voice;
    this.synth?.trigger(resolved, velocity, ctx.currentTime);
    this.callbacks.onHit({
      voice: resolved,
      velocity,
      time: ctx.currentTime,
      bar: this.bar + 1,
      beat: this.beat + 1,
      slot: this.slot,
    });
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.synth = null;
    }
  }

  private handleMicTelemetry(telemetry: MicTelemetry): void {
    this.inputLevel = Math.min(1, telemetry.rms * 6.5);
    if (this.dynamicFollow) {
      this.dynamicsFactor = telemetry.dynamicsFactor;
    }

    if (this.mode === 'listening') {
      if (telemetry.tempo.onsetCount >= 3 && !this.tempoLocked) {
        this.applyTrackedBpm(telemetry.tempo.bpm, true);
      }
      if (this.shouldLockAndJam(telemetry.tempo)) {
        this.applyTrackedBpm(telemetry.tempo.bpm, true);
        if (this.autoAdaptGroove) {
          this.adaptStyleFromEstimate(telemetry.tempo);
        }
        const delaySec = this.computeNextBeatDelaySec(telemetry.tempo, performance.now());
        this.startJamming(true, delaySec);
        return;
      }
    } else if (
      this.mode === 'jamming' &&
      telemetry.onsetDetected &&
      telemetry.tempo.confidence >= 0.65
    ) {
      if (!this.tempoLocked) {
        this.applyTrackedBpm(telemetry.tempo.bpm, false);
      }
      if (this.autoAdaptGroove) {
        this.adaptStyleFromEstimate(telemetry.tempo);
      }
    }

    const now = performance.now();
    if (now - this.lastTelemetryEmit > 60) {
      this.lastTelemetryEmit = now;
      this.emitSnapshot();
    }
  }

  private shouldLockAndJam(estimate: TempoEstimate): boolean {
    if (
      estimate.onsetCount >= LOCK_MIN_ONSETS &&
      estimate.confidence >= LOCK_CONFIDENCE_THRESHOLD
    ) {
      return true;
    }
    return (
      estimate.onsetCount >= FALLBACK_LOCK_ONSETS &&
      estimate.confidence >= FALLBACK_LOCK_CONFIDENCE
    );
  }

  private computeNextBeatDelaySec(estimate: TempoEstimate, nowMs: number): number {
    const beatMs = 60000 / Math.max(60, this.bpm);
    const anchorMs = estimate.lastDownbeatMs || estimate.lastOnsetMs;
    if (!anchorMs) return 0.04;
    const elapsedMs = Math.max(0, nowMs - anchorMs);
    const beatPhaseMs = elapsedMs % beatMs;
    const waitMs = beatPhaseMs < 40 ? 40 : beatMs - beatPhaseMs;
    // Cap drop-in delay so it always starts promptly on the next beat
    return Math.min(0.65, Math.max(0.03, waitMs / 1000));
  }

  private adaptStyleFromEstimate(estimate: TempoEstimate): void {
    if (estimate.detectedMeter === '3/4' && estimate.meterConfidence >= 0.48) {
      if (this.styleId !== 'waltz') {
        this.styleId = 'waltz';
        this.swing = GROOVE_STYLES.waltz.defaultSwing;
      }
      return;
    }

    if (estimate.detectedFeel === 'swung') {
      if (this.styleId !== 'blues-shuffle') {
        this.styleId = 'blues-shuffle';
      }
      const mappedSwing = Math.max(0.25, Math.min(0.55, (estimate.swingRatio - 0.5) * 2.4));
      this.swing = mappedSwing;
      return;
    }

    // 4/4 straight: move off waltz/shuffle if those were auto-selected earlier
    if (this.styleId === 'waltz' || this.styleId === 'blues-shuffle') {
      this.styleId = this.dynamicsFactor >= BUILD_ENTER_THRESHOLD ? 'acoustic-rock' : 'folk-pop';
      this.swing = GROOVE_STYLES[this.styleId].defaultSwing;
    }
  }

  private syncIntensityImmediate(): void {
    if (this.intensityMode !== 'auto') {
      this.activeIntensity = this.intensityMode;
      return;
    }
    this.activeIntensity =
      this.dynamicsFactor >= BUILD_ENTER_THRESHOLD ? 'build' : 'support';
  }

  private updateIntensityAtBarStart(): void {
    if (this.intensityMode !== 'auto') {
      this.activeIntensity = this.intensityMode;
      return;
    }
    if (this.activeIntensity === 'support' && this.dynamicsFactor >= BUILD_ENTER_THRESHOLD) {
      this.activeIntensity = 'build';
    } else if (
      this.activeIntensity === 'build' &&
      this.dynamicsFactor <= SUPPORT_RETURN_THRESHOLD
    ) {
      this.activeIntensity = 'support';
    }
  }

  private applyTrackedBpm(targetBpm: number, snap: boolean): void {
    const [minBpm, maxBpm] = GROOVE_STYLES[this.styleId].bpmRange;
    const clamped = Math.max(minBpm, Math.min(maxBpm, targetBpm));
    if (snap) {
      this.bpm = Math.round(clamped);
    } else {
      const delta = Math.max(-2.5, Math.min(2.5, clamped - this.bpm));
      this.bpm = Math.max(minBpm, Math.min(maxBpm, this.bpm + delta * 0.35));
    }
  }

  private beginTransport(startDelaySec = 0.04): void {
    if (!this.ctx) return;
    this.stopScheduler();
    this.currentBarIndex = 0;
    this.nextSlotIndex = 0;
    this.bar = 0;
    this.beat = 0;
    this.slot = 0;
    this.barStartTime = this.ctx.currentTime + startDelaySec;
    this.schedulerId = window.setInterval(() => this.scheduleLoop(), LOOKAHEAD_MS);
    this.scheduleLoop();
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    for (const t of this.uiHitTimers) {
      clearTimeout(t);
    }
    this.uiHitTimers = [];
  }

  private scheduleLoop(): void {
    if (!this.ctx || !this.synth || this.mode !== 'jamming') return;

    const style = GROOVE_STYLES[this.styleId];
    const slotsPerBar = style.slotsPerBar;

    while (true) {
      const sixteenthSec = 60 / this.bpm / 4;
      const slotOffset = computeSlotOffsetSec(this.nextSlotIndex, sixteenthSec, this.swing);
      const slotTime = this.barStartTime + slotOffset;

      if (slotTime >= this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
        break;
      }

      if (this.nextSlotIndex === 0) {
        this.updateIntensityAtBarStart();
      }

      this.scheduleSlot(this.currentBarIndex, this.nextSlotIndex, slotTime);

      this.nextSlotIndex += 1;
      if (this.nextSlotIndex >= slotsPerBar) {
        const barDuration = slotsPerBar * sixteenthSec;
        this.barStartTime += barDuration;
        this.nextSlotIndex = 0;
        this.currentBarIndex += 1;
      }
    }
  }

  private scheduleSlot(barIndex: number, slotIndex: number, slotTime: number): void {
    if (!this.ctx || !this.synth) return;
    const style = GROOVE_STYLES[this.styleId];
    const barInPhrase = barIndex % 4;
    const isFill = this.autoFills && barInPhrase === 3;
    const activeBank =
      this.activeIntensity === 'build' ? style.buildBars : style.supportBars;
    const patternBar = isFill
      ? style.fillBar
      : activeBank[barIndex % activeBank.length];

    const notes = patternBar.filter((n) => n.slot === slotIndex);
    const dynScale = this.dynamicFollow ? this.dynamicsFactor : 0.9;

    for (const note of notes) {
      if (note.probability !== undefined && Math.random() > note.probability) {
        continue;
      }
      const microJitterSec = (Math.random() - 0.5) * 0.011 * this.humanize;
      const velJitter = 1 + (Math.random() - 0.5) * 0.14 * this.humanize;
      const velocity = Math.max(0.08, Math.min(1, note.velocity * dynScale * velJitter));
      const voice: VoiceId = this.kit === 'cajon' ? mapDrumToCajon(note.voice) : note.voice;
      const hitTime = Math.max(this.ctx.currentTime, slotTime + microJitterSec);

      this.synth.trigger(voice, velocity, hitTime);

      const delayMs = Math.max(0, (hitTime - this.ctx.currentTime) * 1000);
      const beat = Math.floor(slotIndex / 4);
      const timer = window.setTimeout(() => {
        this.callbacks.onHit({
          voice,
          velocity,
          time: hitTime,
          bar: barIndex + 1,
          beat: beat + 1,
          slot: slotIndex,
        });
      }, delayMs);
      this.uiHitTimers.push(timer);
    }

    const delayMs = Math.max(0, (slotTime - this.ctx.currentTime) * 1000);
    const beat = Math.floor(slotIndex / 4);
    const tickTimer = window.setTimeout(() => {
      if (this.mode !== 'jamming') return;
      this.bar = barIndex;
      this.beat = beat;
      this.slot = slotIndex;
      this.emitSnapshot();
    }, delayMs);
    this.uiHitTimers.push(tickTimer);

    if (this.uiHitTimers.length > 96) {
      this.uiHitTimers.splice(0, 48);
    }
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshot(this.getSnapshot());
  }
}
