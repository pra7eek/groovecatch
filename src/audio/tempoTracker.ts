import type { DetectedFeel, MeterId, TempoEstimate } from './types';

export interface TempoTrackerOptions {
  minBpm?: number;
  maxBpm?: number;
  minRefractoryMs?: number;
  maxSilenceResetMs?: number;
  maxOnsets?: number;
}

interface OnsetRecord {
  timeMs: number;
  strength: number;
}

/**
 * Pure TypeScript real-time onset, IOI tempo, swing, and 3/4 vs 4/4 meter estimator.
 */
export class TempoTracker {
  private readonly minBpm: number;
  private readonly maxBpm: number;
  private readonly minRefractoryMs: number;
  private readonly maxSilenceResetMs: number;
  private readonly maxOnsets: number;
  private onsets: OnsetRecord[] = [];
  private currentBpm = 104;
  private currentConfidence = 0;
  private detectedMeter: MeterId = '4/4';
  private meterConfidence = 0;
  private detectedFeel: DetectedFeel = 'straight';
  private swingRatio = 0.5;
  private lastDownbeatMs = 0;

  constructor(options: TempoTrackerOptions = {}) {
    this.minBpm = options.minBpm ?? 64;
    this.maxBpm = options.maxBpm ?? 172;
    this.minRefractoryMs = options.minRefractoryMs ?? 135;
    this.maxSilenceResetMs = options.maxSilenceResetMs ?? 2400;
    this.maxOnsets = options.maxOnsets ?? 24;
  }

  public reset(): void {
    this.onsets = [];
    this.currentConfidence = 0;
    this.detectedMeter = '4/4';
    this.meterConfidence = 0;
    this.detectedFeel = 'straight';
    this.swingRatio = 0.5;
    this.lastDownbeatMs = 0;
  }

  public setFallbackBpm(bpm: number): void {
    this.currentBpm = Math.max(this.minBpm, Math.min(this.maxBpm, bpm));
  }

  public registerOnset(timeMs: number, strength = 0.8): TempoEstimate {
    const last = this.onsets[this.onsets.length - 1];
    if (last) {
      const delta = timeMs - last.timeMs;
      if (delta < this.minRefractoryMs) {
        return this.getEstimate();
      }
      if (delta > this.maxSilenceResetMs) {
        this.reset();
      }
    }

    this.onsets.push({ timeMs, strength: Math.max(0.1, Math.min(1, strength)) });
    if (this.onsets.length > this.maxOnsets) {
      this.onsets.shift();
    }

    if (this.onsets.length >= 3) {
      this.recomputeEstimate();
    }

    return this.getEstimate();
  }

  public getEstimate(): TempoEstimate {
    const last = this.onsets[this.onsets.length - 1];
    return {
      bpm: Math.round(this.currentBpm),
      confidence: this.currentConfidence,
      onsetCount: this.onsets.length,
      lastOnsetMs: last ? last.timeMs : 0,
      detectedMeter: this.detectedMeter,
      meterConfidence: this.meterConfidence,
      detectedFeel: this.detectedFeel,
      swingRatio: this.swingRatio,
      lastDownbeatMs: this.lastDownbeatMs,
    };
  }

  private recomputeEstimate(): void {
    // Use the most recent 14 onsets for responsive BPM estimation
    const tempoWindow = this.onsets.slice(-14);
    const candidates: Array<{ bpm: number; weight: number }> = [];

    for (let i = 1; i < tempoWindow.length; i += 1) {
      const dt1 = tempoWindow[i].timeMs - tempoWindow[i - 1].timeMs;
      const w1 =
        0.5 + 0.5 * Math.min(tempoWindow[i].strength, tempoWindow[i - 1].strength);

      let subWeight = w1 * (0.7 + (i / tempoWindow.length) * 0.6);
      if (i >= 2) {
        const dtPrev = tempoWindow[i - 1].timeMs - tempoWindow[i - 2].timeMs;
        const dt2 = tempoWindow[i].timeMs - tempoWindow[i - 2].timeMs;
        const ratio = Math.max(dtPrev, dt1) / Math.max(1, Math.min(dtPrev, dt1));
        const isShufflePair = ratio >= 1.55 && ratio <= 2.35 && dt2 >= 360 && dt2 <= 1050;
        if (isShufflePair) {
          // A 2:1 long-short pair sums to one swung beat; boost the summed beat and damp the triplet sub-intervals
          this.pushFoldedCandidate(candidates, dt2, w1 * 1.9);
          subWeight *= 0.25;
        } else {
          this.pushFoldedCandidate(candidates, dt2, w1 * 0.45);
        }
      }

      this.pushFoldedCandidate(candidates, dt1, subWeight);
    }

    if (candidates.length === 0) {
      this.currentConfidence = 0;
      return;
    }

    let bestBpm = this.currentBpm;
    let bestScore = -1;
    let totalWeight = 0;
    for (const c of candidates) {
      totalWeight += c.weight;
    }

    const sigma = 2.6;
    const twoSigmaSq = 2 * sigma * sigma;

    for (let bpm = this.minBpm; bpm <= this.maxBpm; bpm += 0.5) {
      let score = 0;
      for (const c of candidates) {
        const diff = bpm - c.bpm;
        score += c.weight * Math.exp(-(diff * diff) / twoSigmaSq);
      }
      const priorDiff = bpm - 108;
      const prior = 0.88 + 0.12 * Math.exp(-(priorDiff * priorDiff) / (2 * 42 * 42));
      const weightedScore = score * prior;

      if (weightedScore > bestScore) {
        bestScore = weightedScore;
        bestBpm = bpm;
      }
    }

    const beatMs = 60000 / bestBpm;
    let consistent = 0;
    const recentStart = Math.max(1, tempoWindow.length - 6);
    const intervalCount = tempoWindow.length - recentStart;

    for (let i = recentStart; i < tempoWindow.length; i += 1) {
      const dt = tempoWindow[i].timeMs - tempoWindow[i - 1].timeMs;
      const ratio = dt / beatMs;
      const nearestSub = [0.5, 1, 1.5, 2].reduce((best, mult) =>
        Math.abs(ratio - mult) < Math.abs(ratio - best) ? mult : best
      );
      const relErr = Math.abs(ratio - nearestSub) / nearestSub;
      if (relErr <= 0.18) {
        consistent += 1;
      }
    }

    const consistencyRatio = intervalCount > 0 ? consistent / intervalCount : 0;
    const countRamp = Math.min(1, (tempoWindow.length - 1) / 3);
    const peakSharpness = Math.min(1, bestScore / Math.max(0.01, totalWeight) + 0.45);
    const rawConfidence = Math.min(1, consistencyRatio * countRamp * peakSharpness);

    if (this.currentConfidence < 0.45) {
      this.currentBpm = bestBpm;
    } else {
      this.currentBpm = this.currentBpm * 0.65 + bestBpm * 0.35;
    }
    this.currentConfidence = Math.max(0, Math.min(1, rawConfidence));

    this.classifyFeel(beatMs);
    this.classifyMeterAndDownbeat(beatMs);
  }

  private classifyFeel(beatMs: number): void {
    const anchorMs = this.onsets[0]?.timeMs ?? 0;
    const ratios: number[] = [];
    for (let i = 2; i < this.onsets.length; i += 1) {
      const dt1 = this.onsets[i - 1].timeMs - this.onsets[i - 2].timeMs;
      const dt2 = this.onsets[i].timeMs - this.onsets[i - 1].timeMs;
      const pair = dt1 + dt2;
      // Evaluate eighth-note strum pairs starting near an integer beat
      if (pair >= beatMs * 0.8 && pair <= beatMs * 1.2) {
        const beatPhase = Math.abs(
          ((this.onsets[i - 2].timeMs - anchorMs) / beatMs) -
            Math.round((this.onsets[i - 2].timeMs - anchorMs) / beatMs)
        );
        if (beatPhase <= 0.24) {
          const ratio = dt1 / pair;
          if (ratio >= 0.38 && ratio <= 0.76) {
            ratios.push(ratio);
          }
        }
      }
    }

    if (ratios.length >= 2) {
      ratios.sort((a, b) => a - b);
      const median = ratios[Math.floor(ratios.length / 2)];
      this.swingRatio = median;
      this.detectedFeel = this.swingRatio >= 0.585 ? 'swung' : 'straight';
    } else {
      this.swingRatio = 0.5;
      this.detectedFeel = 'straight';
    }
  }

  private classifyMeterAndDownbeat(beatMs: number): void {
    if (this.onsets.length < 6) {
      this.meterConfidence = 0;
      this.lastDownbeatMs = this.onsets[this.onsets.length - 1]?.timeMs ?? 0;
      return;
    }

    // Build beat-aligned strength bins anchored at the first onset
    const anchorMs = this.onsets[0].timeMs;
    const beatHits: Array<{ beatIdx: number; strength: number; timeMs: number }> = [];

    for (const onset of this.onsets) {
      const floatBeat = (onset.timeMs - anchorMs) / beatMs;
      const nearestBeat = Math.round(floatBeat);
      const err = Math.abs(floatBeat - nearestBeat);
      if (err <= 0.28) {
        beatHits.push({
          beatIdx: nearestBeat,
          strength: onset.strength,
          timeMs: onset.timeMs,
        });
      }
    }

    if (beatHits.length < 6) {
      this.meterConfidence = 0;
      this.lastDownbeatMs = this.onsets[this.onsets.length - 1].timeMs;
      return;
    }

    const evalPeriod = (period: number) => {
      const sums = new Array<number>(period).fill(0);
      const counts = new Array<number>(period).fill(0);
      for (const hit of beatHits) {
        const mod = ((hit.beatIdx % period) + period) % period;
        sums[mod] += hit.strength;
        counts[mod] += 1;
      }
      const means = sums.map((s, idx) => (counts[idx] > 0 ? s / counts[idx] : 0));
      let bestPhase = 0;
      let bestMean = -1;
      for (let p = 0; p < period; p += 1) {
        if (means[p] > bestMean) {
          bestMean = means[p];
          bestPhase = p;
        }
      }
      const otherMeans = means.filter((_, p) => p !== bestPhase);
      const avgOther =
        otherMeans.reduce((acc, v) => acc + v, 0) / Math.max(1, otherMeans.length);
      const contrast = avgOther > 0 ? (bestMean - avgOther) / avgOther : 0;
      return { bestPhase, contrast, covered: counts.filter((c) => c > 0).length };
    };

    const res3 = evalPeriod(3);
    const res4 = evalPeriod(4);

    if (res3.covered >= 3 && res3.contrast > res4.contrast + 0.08 && res3.contrast > 0.14) {
      this.detectedMeter = '3/4';
      this.meterConfidence = Math.min(1, res3.contrast * 2.1);
      this.lastDownbeatMs = this.findLatestPhaseTime(beatHits, 3, res3.bestPhase);
    } else {
      this.detectedMeter = '4/4';
      this.meterConfidence = Math.min(1, Math.max(0.2, res4.contrast * 2));
      this.lastDownbeatMs = this.findLatestPhaseTime(beatHits, 4, res4.bestPhase);
    }
  }

  private findLatestPhaseTime(
    hits: Array<{ beatIdx: number; timeMs: number }>,
    period: number,
    phase: number
  ): number {
    for (let i = hits.length - 1; i >= 0; i -= 1) {
      const mod = ((hits[i].beatIdx % period) + period) % period;
      if (mod === phase) {
        return hits[i].timeMs;
      }
    }
    return hits[hits.length - 1]?.timeMs ?? 0;
  }

  private pushFoldedCandidate(
    out: Array<{ bpm: number; weight: number }>,
    dtMs: number,
    weight: number
  ): void {
    if (dtMs < 150 || dtMs > 2200) return;
    let bpm = 60000 / dtMs;
    while (bpm < this.minBpm) bpm *= 2;
    while (bpm > this.maxBpm) bpm /= 2;
    if (bpm >= this.minBpm && bpm <= this.maxBpm) {
      out.push({ bpm, weight });
    }
  }
}

export interface MicTelemetry {
  rms: number;
  peak: number;
  onsetDetected: boolean;
  dynamicsFactor: number;
  tempo: TempoEstimate;
}

/**
 * Live Web Audio microphone analyzer with adaptive transient peak picking
 * and clean fallback when no microphone is connected.
 */
export class MicInputAnalyzer {
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private hpFilter: BiquadFilterNode | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private noiseFloor = 0.008;
  private prevEnergy = 0;
  private lastMicOnsetMs = 0;
  private smoothedDynamics = 0.85;
  private sensitivity = 0.68;
  public readonly tracker: TempoTracker;

  constructor(tracker = new TempoTracker()) {
    this.tracker = tracker;
  }

  public setSensitivity(value: number): void {
    this.sensitivity = Math.max(0.15, Math.min(1, value));
  }

  public async start(
    ctx: AudioContext,
    onTelemetry: (telemetry: MicTelemetry) => void
  ): Promise<void> {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone capture is not supported in this browser.');
    }

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    this.source = ctx.createMediaStreamSource(this.stream);
    this.hpFilter = ctx.createBiquadFilter();
    this.hpFilter.type = 'highpass';
    this.hpFilter.frequency.value = 140;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.2;

    this.source.connect(this.hpFilter);
    this.hpFilter.connect(this.analyser);

    const buf = new ArrayBuffer(this.analyser.fftSize * Float32Array.BYTES_PER_ELEMENT);
    this.timeBuffer = new Float32Array(buf);
    this.noiseFloor = 0.008;
    this.prevEnergy = 0;
    this.lastMicOnsetMs = 0;
    const warmupUntilMs = performance.now() + 260;

    const tick = () => {
      if (!this.analyser || !this.timeBuffer) return;
      this.analyser.getFloatTimeDomainData(this.timeBuffer);

      let sumSq = 0;
      let peak = 0;
      for (let i = 0; i < this.timeBuffer.length; i += 1) {
        const s = this.timeBuffer[i];
        sumSq += s * s;
        const abs = Math.abs(s);
        if (abs > peak) peak = abs;
      }

      const rms = Math.sqrt(sumSq / this.timeBuffer.length);
      const nowMs = performance.now();
      if (nowMs < warmupUntilMs) {
        this.noiseFloor = this.noiseFloor * 0.8 + rms * 0.2;
        this.prevEnergy = rms;
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      if (rms < this.noiseFloor * 2.4) {
        this.noiseFloor = this.noiseFloor * 0.96 + rms * 0.04;
      }

      const thresholdMultiplier = 2.6 - this.sensitivity * 1.35;
      const minFloor = 0.006 + (1 - this.sensitivity) * 0.018;
      const threshold = Math.max(minFloor, this.noiseFloor * thresholdMultiplier);
      const flux = rms - this.prevEnergy;
      const cooldownOk = nowMs - this.lastMicOnsetMs >= 195;
      const onsetDetected =
        cooldownOk && rms > threshold && flux > threshold * 0.18;

      this.prevEnergy = this.prevEnergy * 0.6 + rms * 0.4;

      const normalizedLevel = Math.min(1, Math.max(0, (rms - minFloor * 0.6) / 0.14));
      const targetDyn = 0.55 + normalizedLevel * 0.62;
      this.smoothedDynamics = this.smoothedDynamics * 0.9 + targetDyn * 0.1;

      if (onsetDetected) {
        this.lastMicOnsetMs = nowMs;
        const strength = Math.min(1, rms / 0.2);
        this.tracker.registerOnset(nowMs, strength);
      }

      onTelemetry({
        rms,
        peak,
        onsetDetected,
        dynamicsFactor: this.smoothedDynamics,
        tempo: this.tracker.getEstimate(),
      });

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.hpFilter) {
      this.hpFilter.disconnect();
      this.hpFilter = null;
    }
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.stop();
      }
      this.stream = null;
    }
    this.timeBuffer = null;
  }
}
