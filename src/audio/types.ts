export type KitId = 'drums' | 'cajon';

export type MeterId = '4/4' | '3/4';

export type GrooveIntensity = 'support' | 'build';

export type IntensityMode = 'auto' | GrooveIntensity;

export type DetectedFeel = 'straight' | 'swung';

export type StyleId =
  | 'folk-pop'
  | 'acoustic-rock'
  | 'funk-pocket'
  | 'blues-shuffle'
  | 'waltz'
  | 'bossa-nova';

export type DrumVoice =
  | 'kick'
  | 'snare'
  | 'ghost_snare'
  | 'cross_stick'
  | 'hat_closed'
  | 'hat_open'
  | 'ride'
  | 'crash'
  | 'tom_low'
  | 'tom_mid'
  | 'tom_high';

export type CajonVoice =
  | 'cajon_bass'
  | 'cajon_tone'
  | 'cajon_slap'
  | 'cajon_brush'
  | 'cajon_side';

export type VoiceId = DrumVoice | CajonVoice;

export type SessionMode = 'idle' | 'listening' | 'jamming';

export interface PatternNote {
  /** 0-indexed sixteenth-note slot within the bar (0..15 for 4/4, 0..11 for 3/4) */
  slot: number;
  voice: DrumVoice;
  /** Normalized MIDI-like velocity 0..1 */
  velocity: number;
  /** Optional probability 0..1 for subtle human variation */
  probability?: number;
}

export interface GrooveStyle {
  id: StyleId;
  name: string;
  subtitle: string;
  meter: MeterId;
  slotsPerBar: number;
  beatsPerBar: number;
  defaultBpm: number;
  bpmRange: [number, number];
  defaultSwing: number;
  /** Lower-density pocket bars for verses & softer playing */
  supportBars: PatternNote[][];
  /** Higher-energy lift bars for choruses & louder strumming */
  buildBars: PatternNote[][];
  fillBar: PatternNote[];
}

export interface VoiceHitEvent {
  voice: VoiceId;
  velocity: number;
  time: number;
  bar: number;
  beat: number;
  slot: number;
}

export interface TempoEstimate {
  bpm: number;
  confidence: number;
  onsetCount: number;
  lastOnsetMs: number;
  detectedMeter: MeterId;
  meterConfidence: number;
  detectedFeel: DetectedFeel;
  swingRatio: number;
  /** Estimated timestamp (performance.now ms) of the most recent accented downbeat */
  lastDownbeatMs: number;
}
