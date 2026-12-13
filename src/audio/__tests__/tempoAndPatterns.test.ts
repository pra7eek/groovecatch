import { describe, expect, it } from 'vitest';
import {
  GROOVE_STYLES,
  computeSlotOffsetSec,
  mapDrumToCajon,
} from '../patterns';
import { TempoTracker } from '../tempoTracker';

describe('TempoTracker', () => {
  it('converges accurately on steady 120 BPM quarter-note strums', () => {
    const tracker = new TempoTracker();
    let estimate = tracker.getEstimate();
    for (let i = 0; i < 6; i += 1) {
      estimate = tracker.registerOnset(1000 + i * 500, 0.85);
    }
    expect(estimate.onsetCount).toBe(6);
    expect(estimate.bpm).toBeGreaterThanOrEqual(118);
    expect(estimate.bpm).toBeLessThanOrEqual(122);
    expect(estimate.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it('reaches lock confidence within 4 human-jittered strums', () => {
    const tracker = new TempoTracker();
    // ~115 BPM (522ms) with realistic +/- 45ms human timing variance
    const times = [1000, 1505, 2060, 2545];
    let estimate = tracker.getEstimate();
    for (const t of times) {
      estimate = tracker.registerOnset(t, 0.78);
    }
    expect(estimate.onsetCount).toBe(4);
    expect(estimate.bpm).toBeGreaterThanOrEqual(111);
    expect(estimate.bpm).toBeLessThanOrEqual(120);
    expect(estimate.confidence).toBeGreaterThanOrEqual(0.45);
  });

  it('folds fast eighth-note strums into natural BPM range', () => {
    const tracker = new TempoTracker();
    let estimate = tracker.getEstimate();
    for (let i = 0; i < 8; i += 1) {
      estimate = tracker.registerOnset(500 + i * 312.5, 0.8);
    }
    expect(estimate.bpm).toBeGreaterThanOrEqual(94);
    expect(estimate.bpm).toBeLessThanOrEqual(98);
    expect(estimate.confidence).toBeGreaterThan(0.5);
    expect(estimate.detectedFeel).toBe('straight');
  });

  it('detects swung shuffle feel from long-short eighth-note strums', () => {
    const tracker = new TempoTracker();
    // 90 BPM beat = 666.7ms -> triplet shuffle pair: ~444ms + ~222ms
    let t = 1000;
    let estimate = tracker.getEstimate();
    for (let beat = 0; beat < 5; beat += 1) {
      estimate = tracker.registerOnset(t, 0.88);
      t += 444;
      estimate = tracker.registerOnset(t, 0.56);
      t += 222;
    }
    expect(estimate.detectedFeel).toBe('swung');
    expect(estimate.swingRatio).toBeGreaterThan(0.585);
  });

  it('detects 3/4 waltz meter from recurring 3-beat downbeat accents', () => {
    const tracker = new TempoTracker();
    // 100 BPM = 600ms/beat, strong Beat 1 followed by lighter Beats 2 and 3
    let estimate = tracker.getEstimate();
    for (let i = 0; i < 12; i += 1) {
      const strength = i % 3 === 0 ? 0.96 : 0.42;
      estimate = tracker.registerOnset(1000 + i * 600, strength);
    }
    expect(estimate.detectedMeter).toBe('3/4');
    expect(estimate.meterConfidence).toBeGreaterThan(0.45);
  });

  it('detects 4/4 meter from recurring 4-beat downbeat accents', () => {
    const tracker = new TempoTracker();
    let estimate = tracker.getEstimate();
    for (let i = 0; i < 12; i += 1) {
      const strength = i % 4 === 0 ? 0.96 : i % 4 === 2 ? 0.62 : 0.4;
      estimate = tracker.registerOnset(1000 + i * 540, strength);
    }
    expect(estimate.detectedMeter).toBe('4/4');
  });

  it('ignores double-trigger peaks inside refractory window', () => {
    const tracker = new TempoTracker({ minRefractoryMs: 140 });
    tracker.registerOnset(1000, 0.9);
    const afterBounce = tracker.registerOnset(1060, 0.7);
    expect(afterBounce.onsetCount).toBe(1);
  });

  it('resets onset window after long silence', () => {
    const tracker = new TempoTracker({ maxSilenceResetMs: 2400 });
    tracker.registerOnset(1000, 0.9);
    tracker.registerOnset(1500, 0.9);
    const afterPause = tracker.registerOnset(5000, 0.9);
    expect(afterPause.onsetCount).toBe(1);
    expect(afterPause.confidence).toBe(0);
  });
});

describe('Groove patterns & cajon mapping', () => {
  it('keeps all support, build, and fill pattern slots within valid bar bounds', () => {
    for (const style of Object.values(GROOVE_STYLES)) {
      expect(style.supportBars.length).toBeGreaterThanOrEqual(2);
      expect(style.buildBars.length).toBeGreaterThanOrEqual(2);
      for (const bar of [...style.supportBars, ...style.buildBars, style.fillBar]) {
        for (const note of bar) {
          expect(note.slot).toBeGreaterThanOrEqual(0);
          expect(note.slot).toBeLessThan(style.slotsPerBar);
          expect(note.velocity).toBeGreaterThan(0);
          expect(note.velocity).toBeLessThanOrEqual(1);
          expect(mapDrumToCajon(note.voice)).toMatch(/^cajon_/);
        }
      }
    }
  });

  it('delays swung off-beats while leaving downbeats untouched', () => {
    const sixteenth = 0.125;
    expect(computeSlotOffsetSec(0, sixteenth, 0.4)).toBe(0);
    expect(computeSlotOffsetSec(4, sixteenth, 0.4)).toBe(0.5);
    expect(computeSlotOffsetSec(2, sixteenth, 0.4)).toBeGreaterThan(0.25);
    expect(computeSlotOffsetSec(2, sixteenth, 0)).toBe(0.25);
  });
});
