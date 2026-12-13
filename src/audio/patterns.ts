import type { CajonVoice, DrumVoice, GrooveStyle, PatternNote, StyleId } from './types';

const DRUM_TO_CAJON_MAP: Record<DrumVoice, CajonVoice> = {
  kick: 'cajon_bass',
  snare: 'cajon_slap',
  ghost_snare: 'cajon_brush',
  cross_stick: 'cajon_side',
  hat_closed: 'cajon_side',
  hat_open: 'cajon_tone',
  ride: 'cajon_tone',
  crash: 'cajon_slap',
  tom_low: 'cajon_bass',
  tom_mid: 'cajon_tone',
  tom_high: 'cajon_slap',
};

export function mapDrumToCajon(voice: DrumVoice): CajonVoice {
  return DRUM_TO_CAJON_MAP[voice];
}

function hatsEighth(accentBeat = 0.72, offbeat = 0.44): PatternNote[] {
  const notes: PatternNote[] = [];
  for (let slot = 0; slot < 16; slot += 2) {
    notes.push({
      slot,
      voice: 'hat_closed',
      velocity: slot % 4 === 0 ? accentBeat : offbeat,
    });
  }
  return notes;
}

function hatsSixteenth(accent = 0.68): PatternNote[] {
  const notes: PatternNote[] = [];
  for (let slot = 0; slot < 16; slot += 1) {
    const vel = slot % 4 === 0 ? accent : slot % 2 === 0 ? accent * 0.68 : accent * 0.42;
    notes.push({ slot, voice: 'hat_closed', velocity: vel });
  }
  return notes;
}

function rideEighth(accent = 0.74, offbeat = 0.5): PatternNote[] {
  const notes: PatternNote[] = [];
  for (let slot = 0; slot < 16; slot += 2) {
    notes.push({
      slot,
      voice: 'ride',
      velocity: slot % 4 === 0 ? accent : offbeat,
    });
  }
  return notes;
}

export const GROOVE_STYLES: Record<StyleId, GrooveStyle> = {
  'folk-pop': {
    id: 'folk-pop',
    name: 'Folk Pop',
    subtitle: 'Acoustic pocket shifting from cross-stick support to open-hat lift',
    meter: '4/4',
    slotsPerBar: 16,
    beatsPerBar: 4,
    defaultBpm: 104,
    bpmRange: [68, 152],
    defaultSwing: 0.06,
    supportBars: [
      [
        { slot: 0, voice: 'hat_closed', velocity: 0.52 },
        { slot: 4, voice: 'hat_closed', velocity: 0.46 },
        { slot: 8, voice: 'hat_closed', velocity: 0.52 },
        { slot: 12, voice: 'hat_closed', velocity: 0.46 },
        { slot: 0, voice: 'kick', velocity: 0.82 },
        { slot: 4, voice: 'cross_stick', velocity: 0.68 },
        { slot: 8, voice: 'kick', velocity: 0.76 },
        { slot: 12, voice: 'cross_stick', velocity: 0.72 },
      ],
      [
        { slot: 0, voice: 'hat_closed', velocity: 0.54 },
        { slot: 2, voice: 'hat_closed', velocity: 0.36 },
        { slot: 4, voice: 'hat_closed', velocity: 0.48 },
        { slot: 8, voice: 'hat_closed', velocity: 0.54 },
        { slot: 10, voice: 'hat_closed', velocity: 0.36 },
        { slot: 12, voice: 'hat_closed', velocity: 0.48 },
        { slot: 0, voice: 'kick', velocity: 0.82 },
        { slot: 4, voice: 'cross_stick', velocity: 0.7 },
        { slot: 6, voice: 'kick', velocity: 0.58 },
        { slot: 10, voice: 'kick', velocity: 0.62, probability: 0.75 },
        { slot: 12, voice: 'cross_stick', velocity: 0.72 },
      ],
    ],
    buildBars: [
      [
        ...hatsEighth(0.7, 0.46),
        { slot: 0, voice: 'crash', velocity: 0.68, probability: 0.4 },
        { slot: 0, voice: 'kick', velocity: 0.9 },
        { slot: 4, voice: 'snare', velocity: 0.8 },
        { slot: 6, voice: 'kick', velocity: 0.68 },
        { slot: 8, voice: 'kick', velocity: 0.86 },
        { slot: 10, voice: 'ghost_snare', velocity: 0.36, probability: 0.8 },
        { slot: 12, voice: 'snare', velocity: 0.86 },
      ],
      [
        ...hatsEighth(0.72, 0.48),
        { slot: 0, voice: 'kick', velocity: 0.88 },
        { slot: 4, voice: 'snare', velocity: 0.82 },
        { slot: 6, voice: 'kick', velocity: 0.7 },
        { slot: 10, voice: 'kick', velocity: 0.76 },
        { slot: 12, voice: 'snare', velocity: 0.88 },
        { slot: 14, voice: 'hat_open', velocity: 0.6 },
      ],
    ],
    fillBar: [
      { slot: 0, voice: 'kick', velocity: 0.88 },
      { slot: 0, voice: 'hat_closed', velocity: 0.65 },
      { slot: 2, voice: 'hat_closed', velocity: 0.45 },
      { slot: 4, voice: 'snare', velocity: 0.8 },
      { slot: 6, voice: 'kick', velocity: 0.68 },
      { slot: 8, voice: 'snare', velocity: 0.74 },
      { slot: 10, voice: 'tom_high', velocity: 0.76 },
      { slot: 12, voice: 'tom_mid', velocity: 0.82 },
      { slot: 14, voice: 'tom_low', velocity: 0.86 },
      { slot: 15, voice: 'snare', velocity: 0.64, probability: 0.8 },
    ],
  },
  'acoustic-rock': {
    id: 'acoustic-rock',
    name: 'Acoustic Rock',
    subtitle: 'Steady rock pulse opening into crash-driven chorus energy',
    meter: '4/4',
    slotsPerBar: 16,
    beatsPerBar: 4,
    defaultBpm: 118,
    bpmRange: [76, 168],
    defaultSwing: 0.02,
    supportBars: [
      [
        ...hatsEighth(0.68, 0.44),
        { slot: 0, voice: 'kick', velocity: 0.86 },
        { slot: 4, voice: 'snare', velocity: 0.78 },
        { slot: 8, voice: 'kick', velocity: 0.82 },
        { slot: 12, voice: 'snare', velocity: 0.8 },
      ],
      [
        ...hatsEighth(0.68, 0.46),
        { slot: 0, voice: 'kick', velocity: 0.86 },
        { slot: 4, voice: 'snare', velocity: 0.78 },
        { slot: 8, voice: 'kick', velocity: 0.82 },
        { slot: 10, voice: 'kick', velocity: 0.68 },
        { slot: 12, voice: 'snare', velocity: 0.82 },
      ],
    ],
    buildBars: [
      [
        ...rideEighth(0.76, 0.52),
        { slot: 0, voice: 'crash', velocity: 0.78, probability: 0.55 },
        { slot: 0, voice: 'kick', velocity: 0.95 },
        { slot: 4, voice: 'snare', velocity: 0.92 },
        { slot: 8, voice: 'kick', velocity: 0.9 },
        { slot: 10, voice: 'kick', velocity: 0.8 },
        { slot: 12, voice: 'snare', velocity: 0.94 },
      ],
      [
        ...rideEighth(0.76, 0.54),
        { slot: 0, voice: 'kick', velocity: 0.94 },
        { slot: 3, voice: 'kick', velocity: 0.66 },
        { slot: 4, voice: 'snare', velocity: 0.9 },
        { slot: 6, voice: 'ghost_snare', velocity: 0.4 },
        { slot: 8, voice: 'kick', velocity: 0.88 },
        { slot: 12, voice: 'snare', velocity: 0.94 },
        { slot: 14, voice: 'hat_open', velocity: 0.7 },
      ],
    ],
    fillBar: [
      { slot: 0, voice: 'kick', velocity: 0.92 },
      { slot: 0, voice: 'hat_closed', velocity: 0.75 },
      { slot: 2, voice: 'hat_closed', velocity: 0.52 },
      { slot: 4, voice: 'snare', velocity: 0.9 },
      { slot: 6, voice: 'kick', velocity: 0.72 },
      { slot: 8, voice: 'snare', velocity: 0.84 },
      { slot: 9, voice: 'ghost_snare', velocity: 0.54 },
      { slot: 10, voice: 'snare', velocity: 0.88 },
      { slot: 12, voice: 'tom_mid', velocity: 0.84 },
      { slot: 14, voice: 'tom_low', velocity: 0.9 },
      { slot: 14, voice: 'kick', velocity: 0.76 },
    ],
  },
  'funk-pocket': {
    id: 'funk-pocket',
    name: 'Funk Pocket',
    subtitle: 'Tight 8th support building into syncopated 16th ghost-note groove',
    meter: '4/4',
    slotsPerBar: 16,
    beatsPerBar: 4,
    defaultBpm: 96,
    bpmRange: [72, 136],
    defaultSwing: 0.14,
    supportBars: [
      [
        ...hatsEighth(0.66, 0.44),
        { slot: 0, voice: 'kick', velocity: 0.88 },
        { slot: 4, voice: 'snare', velocity: 0.82 },
        { slot: 7, voice: 'ghost_snare', velocity: 0.34 },
        { slot: 10, voice: 'kick', velocity: 0.78 },
        { slot: 12, voice: 'snare', velocity: 0.84 },
      ],
      [
        ...hatsEighth(0.66, 0.44),
        { slot: 0, voice: 'kick', velocity: 0.88 },
        { slot: 2, voice: 'kick', velocity: 0.62 },
        { slot: 4, voice: 'snare', velocity: 0.82 },
        { slot: 10, voice: 'kick', velocity: 0.78 },
        { slot: 12, voice: 'snare', velocity: 0.84 },
        { slot: 14, voice: 'hat_open', velocity: 0.56 },
      ],
    ],
    buildBars: [
      [
        ...hatsSixteenth(0.72),
        { slot: 0, voice: 'kick', velocity: 0.95 },
        { slot: 3, voice: 'ghost_snare', velocity: 0.38 },
        { slot: 4, voice: 'snare', velocity: 0.92 },
        { slot: 7, voice: 'ghost_snare', velocity: 0.4 },
        { slot: 9, voice: 'ghost_snare', velocity: 0.36, probability: 0.85 },
        { slot: 10, voice: 'kick', velocity: 0.84 },
        { slot: 12, voice: 'snare', velocity: 0.94 },
        { slot: 14, voice: 'hat_open', velocity: 0.66 },
      ],
      [
        ...hatsSixteenth(0.7),
        { slot: 0, voice: 'kick', velocity: 0.94 },
        { slot: 2, voice: 'kick', velocity: 0.7 },
        { slot: 4, voice: 'snare', velocity: 0.92 },
        { slot: 7, voice: 'ghost_snare', velocity: 0.42 },
        { slot: 10, voice: 'kick', velocity: 0.86 },
        { slot: 11, voice: 'kick', velocity: 0.7, probability: 0.8 },
        { slot: 12, voice: 'snare', velocity: 0.94 },
        { slot: 15, voice: 'ghost_snare', velocity: 0.38 },
      ],
    ],
    fillBar: [
      { slot: 0, voice: 'kick', velocity: 0.94 },
      { slot: 0, voice: 'hat_closed', velocity: 0.7 },
      { slot: 2, voice: 'hat_closed', velocity: 0.48 },
      { slot: 4, voice: 'snare', velocity: 0.9 },
      { slot: 7, voice: 'ghost_snare', velocity: 0.42 },
      { slot: 8, voice: 'kick', velocity: 0.84 },
      { slot: 10, voice: 'snare', velocity: 0.86 },
      { slot: 11, voice: 'tom_high', velocity: 0.78 },
      { slot: 12, voice: 'tom_mid', velocity: 0.84 },
      { slot: 14, voice: 'snare', velocity: 0.88 },
      { slot: 15, voice: 'kick', velocity: 0.78 },
    ],
  },
  'blues-shuffle': {
    id: 'blues-shuffle',
    name: 'Blues Shuffle',
    subtitle: 'Swung ride & snare shuffle scaling from brush feel to full push',
    meter: '4/4',
    slotsPerBar: 16,
    beatsPerBar: 4,
    defaultBpm: 92,
    bpmRange: [60, 144],
    defaultSwing: 0.44,
    supportBars: [
      [
        { slot: 0, voice: 'hat_closed', velocity: 0.62 },
        { slot: 2, voice: 'hat_closed', velocity: 0.42 },
        { slot: 4, voice: 'hat_closed', velocity: 0.6 },
        { slot: 6, voice: 'hat_closed', velocity: 0.42 },
        { slot: 8, voice: 'hat_closed', velocity: 0.62 },
        { slot: 10, voice: 'hat_closed', velocity: 0.42 },
        { slot: 12, voice: 'hat_closed', velocity: 0.6 },
        { slot: 14, voice: 'hat_closed', velocity: 0.44 },
        { slot: 0, voice: 'kick', velocity: 0.84 },
        { slot: 4, voice: 'cross_stick', velocity: 0.72 },
        { slot: 8, voice: 'kick', velocity: 0.78 },
        { slot: 12, voice: 'cross_stick', velocity: 0.74 },
      ],
      [
        { slot: 0, voice: 'hat_closed', velocity: 0.62 },
        { slot: 2, voice: 'hat_closed', velocity: 0.44 },
        { slot: 4, voice: 'hat_closed', velocity: 0.6 },
        { slot: 6, voice: 'hat_closed', velocity: 0.44 },
        { slot: 8, voice: 'hat_closed', velocity: 0.62 },
        { slot: 10, voice: 'hat_closed', velocity: 0.44 },
        { slot: 12, voice: 'hat_closed', velocity: 0.6 },
        { slot: 14, voice: 'hat_closed', velocity: 0.46 },
        { slot: 0, voice: 'kick', velocity: 0.84 },
        { slot: 4, voice: 'snare', velocity: 0.74 },
        { slot: 8, voice: 'kick', velocity: 0.8 },
        { slot: 12, voice: 'snare', velocity: 0.76 },
        { slot: 14, voice: 'kick', velocity: 0.62 },
      ],
    ],
    buildBars: [
      [
        ...rideEighth(0.76, 0.54),
        { slot: 0, voice: 'kick', velocity: 0.92 },
        { slot: 4, voice: 'snare', velocity: 0.88 },
        { slot: 6, voice: 'kick', velocity: 0.66 },
        { slot: 8, voice: 'kick', velocity: 0.86 },
        { slot: 10, voice: 'ghost_snare', velocity: 0.4 },
        { slot: 12, voice: 'snare', velocity: 0.9 },
      ],
      [
        ...rideEighth(0.78, 0.54),
        { slot: 0, voice: 'kick', velocity: 0.94 },
        { slot: 4, voice: 'snare', velocity: 0.88 },
        { slot: 8, voice: 'kick', velocity: 0.88 },
        { slot: 10, voice: 'kick', velocity: 0.7 },
        { slot: 12, voice: 'snare', velocity: 0.92 },
        { slot: 14, voice: 'kick', velocity: 0.74 },
      ],
    ],
    fillBar: [
      { slot: 0, voice: 'ride', velocity: 0.74 },
      { slot: 0, voice: 'kick', velocity: 0.9 },
      { slot: 4, voice: 'snare', velocity: 0.84 },
      { slot: 8, voice: 'snare', velocity: 0.78 },
      { slot: 10, voice: 'tom_high', velocity: 0.74 },
      { slot: 12, voice: 'tom_mid', velocity: 0.8 },
      { slot: 14, voice: 'tom_low', velocity: 0.86 },
    ],
  },
  waltz: {
    id: 'waltz',
    name: 'Waltz 3/4',
    subtitle: 'Three-beat sway rising from cross-stick pocket to full snare chorus',
    meter: '3/4',
    slotsPerBar: 12,
    beatsPerBar: 3,
    defaultBpm: 102,
    bpmRange: [64, 150],
    defaultSwing: 0.04,
    supportBars: [
      [
        { slot: 0, voice: 'kick', velocity: 0.84 },
        { slot: 0, voice: 'hat_closed', velocity: 0.56 },
        { slot: 4, voice: 'cross_stick', velocity: 0.68 },
        { slot: 4, voice: 'hat_closed', velocity: 0.44 },
        { slot: 8, voice: 'cross_stick', velocity: 0.6 },
        { slot: 8, voice: 'hat_closed', velocity: 0.42 },
      ],
      [
        { slot: 0, voice: 'kick', velocity: 0.86 },
        { slot: 0, voice: 'hat_closed', velocity: 0.58 },
        { slot: 4, voice: 'cross_stick', velocity: 0.7 },
        { slot: 4, voice: 'hat_closed', velocity: 0.46 },
        { slot: 6, voice: 'kick', velocity: 0.52, probability: 0.65 },
        { slot: 8, voice: 'cross_stick', velocity: 0.62 },
        { slot: 8, voice: 'hat_closed', velocity: 0.44 },
      ],
    ],
    buildBars: [
      [
        { slot: 0, voice: 'kick', velocity: 0.92 },
        { slot: 0, voice: 'ride', velocity: 0.7 },
        { slot: 2, voice: 'hat_closed', velocity: 0.42 },
        { slot: 4, voice: 'snare', velocity: 0.72 },
        { slot: 4, voice: 'ride', velocity: 0.56 },
        { slot: 6, voice: 'kick', velocity: 0.64 },
        { slot: 8, voice: 'ghost_snare', velocity: 0.46 },
        { slot: 8, voice: 'ride', velocity: 0.56 },
        { slot: 10, voice: 'hat_open', velocity: 0.54, probability: 0.65 },
      ],
      [
        { slot: 0, voice: 'kick', velocity: 0.94 },
        { slot: 0, voice: 'ride', velocity: 0.72 },
        { slot: 4, voice: 'snare', velocity: 0.78 },
        { slot: 4, voice: 'ride', velocity: 0.58 },
        { slot: 8, voice: 'snare', velocity: 0.68 },
        { slot: 8, voice: 'ride', velocity: 0.56 },
        { slot: 10, voice: 'kick', velocity: 0.66 },
      ],
    ],
    fillBar: [
      { slot: 0, voice: 'kick', velocity: 0.9 },
      { slot: 0, voice: 'ride', velocity: 0.68 },
      { slot: 4, voice: 'snare', velocity: 0.72 },
      { slot: 6, voice: 'tom_high', velocity: 0.68 },
      { slot: 8, voice: 'tom_mid', velocity: 0.76 },
      { slot: 10, voice: 'tom_low', velocity: 0.82 },
    ],
  },
  'bossa-nova': {
    id: 'bossa-nova',
    name: 'Bossa Nova',
    subtitle: 'Brazilian clave cross-stick & feathered bass pulse',
    meter: '4/4',
    slotsPerBar: 16,
    beatsPerBar: 4,
    defaultBpm: 112,
    bpmRange: [76, 148],
    defaultSwing: 0,
    supportBars: [
      [
        ...hatsEighth(0.5, 0.38),
        { slot: 0, voice: 'kick', velocity: 0.8 },
        { slot: 0, voice: 'cross_stick', velocity: 0.72 },
        { slot: 3, voice: 'kick', velocity: 0.64 },
        { slot: 4, voice: 'kick', velocity: 0.76 },
        { slot: 6, voice: 'cross_stick', velocity: 0.7 },
        { slot: 8, voice: 'kick', velocity: 0.78 },
        { slot: 10, voice: 'cross_stick', velocity: 0.7 },
        { slot: 12, voice: 'kick', velocity: 0.76 },
        { slot: 12, voice: 'cross_stick', velocity: 0.72 },
      ],
      [
        ...hatsEighth(0.52, 0.4),
        { slot: 0, voice: 'kick', velocity: 0.8 },
        { slot: 3, voice: 'kick', velocity: 0.64 },
        { slot: 3, voice: 'cross_stick', velocity: 0.7 },
        { slot: 4, voice: 'kick', velocity: 0.76 },
        { slot: 8, voice: 'kick', velocity: 0.78 },
        { slot: 8, voice: 'cross_stick', velocity: 0.72 },
        { slot: 11, voice: 'kick', velocity: 0.64 },
        { slot: 12, voice: 'kick', velocity: 0.76 },
        { slot: 12, voice: 'cross_stick', velocity: 0.72 },
      ],
    ],
    buildBars: [
      [
        ...hatsEighth(0.62, 0.48),
        { slot: 0, voice: 'kick', velocity: 0.88 },
        { slot: 0, voice: 'cross_stick', velocity: 0.8 },
        { slot: 3, voice: 'kick', velocity: 0.72 },
        { slot: 3, voice: 'cross_stick', velocity: 0.76 },
        { slot: 4, voice: 'kick', velocity: 0.82 },
        { slot: 6, voice: 'cross_stick', velocity: 0.78 },
        { slot: 7, voice: 'kick', velocity: 0.7 },
        { slot: 8, voice: 'kick', velocity: 0.86 },
        { slot: 10, voice: 'cross_stick', velocity: 0.76 },
        { slot: 11, voice: 'kick', velocity: 0.72 },
        { slot: 12, voice: 'kick', velocity: 0.82 },
        { slot: 12, voice: 'cross_stick', velocity: 0.8 },
        { slot: 15, voice: 'kick', velocity: 0.7 },
      ],
      [
        ...hatsEighth(0.64, 0.5),
        { slot: 0, voice: 'kick', velocity: 0.88 },
        { slot: 2, voice: 'cross_stick', velocity: 0.76 },
        { slot: 3, voice: 'kick', velocity: 0.72 },
        { slot: 4, voice: 'kick', velocity: 0.82 },
        { slot: 5, voice: 'cross_stick', velocity: 0.78 },
        { slot: 7, voice: 'kick', velocity: 0.7 },
        { slot: 8, voice: 'kick', velocity: 0.86 },
        { slot: 8, voice: 'cross_stick', velocity: 0.8 },
        { slot: 11, voice: 'kick', velocity: 0.72 },
        { slot: 12, voice: 'kick', velocity: 0.82 },
        { slot: 12, voice: 'cross_stick', velocity: 0.8 },
        { slot: 15, voice: 'kick', velocity: 0.7 },
      ],
    ],
    fillBar: [
      ...hatsEighth(0.58, 0.45),
      { slot: 0, voice: 'kick', velocity: 0.86 },
      { slot: 0, voice: 'cross_stick', velocity: 0.78 },
      { slot: 3, voice: 'kick', velocity: 0.7 },
      { slot: 4, voice: 'kick', velocity: 0.8 },
      { slot: 6, voice: 'cross_stick', velocity: 0.74 },
      { slot: 8, voice: 'tom_high', velocity: 0.68 },
      { slot: 10, voice: 'tom_mid', velocity: 0.72 },
      { slot: 12, voice: 'tom_low', velocity: 0.78 },
      { slot: 14, voice: 'ghost_snare', velocity: 0.48 },
    ],
  },
};

export function computeSlotOffsetSec(
  slot: number,
  sixteenthSec: number,
  swingAmount: number
): number {
  const base = slot * sixteenthSec;
  if (swingAmount <= 0) return base;
  if (slot % 4 === 2) {
    return base + sixteenthSec * 0.42 * swingAmount;
  }
  if (slot % 2 === 1) {
    return base + sixteenthSec * 0.28 * swingAmount;
  }
  return base;
}
