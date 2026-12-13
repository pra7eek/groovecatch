import type { VoiceId } from './types';

function createNoiseBuffer(ctx: AudioContext, durationSec = 1.5): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function createRoomImpulse(ctx: AudioContext, durationSec = 0.72, decay = 3.2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const env = Math.pow(1 - i / length, decay);
      // Slight stereo decorrelation for natural practice-room width
      const earlyBoost = i < ctx.sampleRate * 0.018 ? 0.55 : 1;
      channelData[i] = (Math.random() * 2 - 1) * env * earlyBoost;
    }
  }
  return impulse;
}

function createWarmSatCurve(amount = 0.18): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
  const curve = new Float32Array(buffer);
  const k = amount * 12;
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

export class PercussionSynth {
  private readonly ctx: AudioContext;
  private readonly dryBus: GainNode;
  private readonly roomSend: GainNode;
  private readonly masterGain: GainNode;
  private readonly noiseBuffer: AudioBuffer;
  private openHatGain: GainNode | null = null;
  private openHatStopTime = 0;

  constructor(ctx: AudioContext, initialVolume = 0.8) {
    this.ctx = ctx;
    this.noiseBuffer = createNoiseBuffer(ctx, 1.5);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = initialVolume;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 14;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    const saturator = ctx.createWaveShaper();
    saturator.curve = createWarmSatCurve(0.14);
    saturator.oversample = '2x';

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 0.92;

    this.roomSend = ctx.createGain();
    this.roomSend.gain.value = 0.22;

    const convolver = ctx.createConvolver();
    convolver.buffer = createRoomImpulse(ctx, 0.72, 3.3);

    const roomReturn = ctx.createGain();
    roomReturn.gain.value = 0.7;

    this.dryBus.connect(saturator);
    this.roomSend.connect(convolver);
    convolver.connect(roomReturn);
    roomReturn.connect(saturator);

    saturator.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);
  }

  public setMasterVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
  }

  public trigger(voice: VoiceId, velocity: number, when = this.ctx.currentTime): void {
    const vel = Math.max(0.05, Math.min(1, velocity));
    // Subtle round-robin organic pitch/gain jitter
    const rrPitch = 1 + (Math.random() - 0.5) * 0.025;
    const rrVel = vel * (0.94 + Math.random() * 0.12);

    switch (voice) {
      case 'kick':
        this.playKick(when, rrVel, rrPitch);
        break;
      case 'snare':
        this.playSnare(when, rrVel, rrPitch, 0.22);
        break;
      case 'ghost_snare':
        this.playSnare(when, rrVel * 0.62, rrPitch * 1.03, 0.11);
        break;
      case 'cross_stick':
        this.playCrossStick(when, rrVel, rrPitch);
        break;
      case 'hat_closed':
        this.chokeOpenHat(when);
        this.playHiHat(when, rrVel, rrPitch, 0.065, 7600);
        break;
      case 'hat_open':
        this.chokeOpenHat(when);
        this.playHiHat(when, rrVel, rrPitch, 0.36, 6800, true);
        break;
      case 'ride':
        this.playCymbal(when, rrVel, rrPitch, 0.72, 4200, 0.25);
        break;
      case 'crash':
        this.playCymbal(when, rrVel, rrPitch, 1.15, 2900, 0.55);
        break;
      case 'tom_low':
        this.playTom(when, rrVel, 92 * rrPitch, 58 * rrPitch, 0.34);
        break;
      case 'tom_mid':
        this.playTom(when, rrVel, 134 * rrPitch, 86 * rrPitch, 0.28);
        break;
      case 'tom_high':
        this.playTom(when, rrVel, 182 * rrPitch, 118 * rrPitch, 0.24);
        break;
      case 'cajon_bass':
        this.playCajonBass(when, rrVel, rrPitch);
        break;
      case 'cajon_tone':
        this.playCajonTone(when, rrVel, rrPitch);
        break;
      case 'cajon_slap':
        this.playCajonSlap(when, rrVel, rrPitch);
        break;
      case 'cajon_brush':
        this.playCajonBrush(when, rrVel, rrPitch);
        break;
      case 'cajon_side':
        this.playCajonSide(when, rrVel, rrPitch);
        break;
    }
  }

  private chokeOpenHat(when: number): void {
    if (this.openHatGain && when < this.openHatStopTime) {
      try {
        this.openHatGain.gain.cancelScheduledValues(when);
        this.openHatGain.gain.setValueAtTime(this.openHatGain.gain.value, when);
        this.openHatGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.028);
      } catch {
        // Ignore stale audio node errors
      }
      this.openHatGain = null;
    }
  }

  private route(node: AudioNode, roomAmount = 0.22): void {
    node.connect(this.dryBus);
    if (roomAmount > 0) {
      const send = this.ctx.createGain();
      send.gain.value = roomAmount;
      node.connect(send);
      send.connect(this.roomSend);
    }
  }

  private playKick(when: number, vel: number, pitchScale: number): void {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148 * pitchScale, when);
    osc.frequency.exponentialRampToValueAtTime(52 * pitchScale, when + 0.055);
    osc.frequency.exponentialRampToValueAtTime(41 * pitchScale, when + 0.28);

    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(vel * 0.96, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.34);

    osc.connect(gain);
    this.route(gain, 0.14);
    osc.start(when);
    osc.stop(when + 0.36);

    // Beater click
    const click = this.ctx.createBufferSource();
    click.buffer = this.noiseBuffer;
    const clickFilter = this.ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.value = 2400;
    clickFilter.Q.value = 1.6;
    const clickGain = this.ctx.createGain();
    clickGain.gain.setValueAtTime(vel * 0.28, when);
    clickGain.gain.exponentialRampToValueAtTime(0.001, when + 0.018);

    click.connect(clickFilter);
    clickFilter.connect(clickGain);
    this.route(clickGain, 0.08);
    click.start(when);
    click.stop(when + 0.024);
  }

  private playSnare(when: number, vel: number, pitchScale: number, noiseDecay: number): void {
    // Drum body
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215 * pitchScale, when);
    body.frequency.exponentialRampToValueAtTime(132 * pitchScale, when + 0.085);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(vel * 0.55, when);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, when + 0.12);

    body.connect(bodyGain);
    this.route(bodyGain, 0.28);
    body.start(when);
    body.stop(when + 0.14);

    // Snare wires
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1550;

    const peak = this.ctx.createBiquadFilter();
    peak.type = 'peaking';
    peak.frequency.value = 3200;
    peak.gain.value = 4;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(vel * 0.68, when);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, when + noiseDecay);

    noise.connect(hp);
    hp.connect(peak);
    peak.connect(noiseGain);
    this.route(noiseGain, 0.34);
    noise.start(when);
    noise.stop(when + noiseDecay + 0.02);
  }

  private playCrossStick(when: number, vel: number, pitchScale: number): void {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(840 * pitchScale, when);
    osc2.frequency.setValueAtTime(1410 * pitchScale, when);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1220;
    bp.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.54, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.048);

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(gain);
    this.route(gain, 0.25);
    osc1.start(when);
    osc2.start(when);
    osc1.stop(when + 0.06);
    osc2.stop(when + 0.06);
  }

  private playHiHat(
    when: number,
    vel: number,
    pitchScale: number,
    decay: number,
    cutoffHz: number,
    trackChoke = false
  ): void {
    const ratios = [263, 400, 421, 474, 587, 845];
    const mix = this.ctx.createGain();
    mix.gain.value = 0.22;

    for (const ratio of ratios) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = ratio * 1.45 * pitchScale;
      osc.connect(mix);
      osc.start(when);
      osc.stop(when + decay + 0.03);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const noiseMix = this.ctx.createGain();
    noiseMix.gain.value = 0.65;
    noise.connect(noiseMix);
    noiseMix.connect(mix);
    noise.start(when);
    noise.stop(when + decay + 0.03);

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = cutoffHz;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vel * 0.42, when);
    env.gain.exponentialRampToValueAtTime(0.001, when + decay);

    mix.connect(hp);
    hp.connect(env);
    this.route(env, 0.2);

    if (trackChoke) {
      this.openHatGain = env;
      this.openHatStopTime = when + decay;
    }
  }

  private playCymbal(
    when: number,
    vel: number,
    pitchScale: number,
    decay: number,
    cutoffHz: number,
    roomAmt: number
  ): void {
    const partials = [312, 468, 591, 742, 926, 1180];
    const sum = this.ctx.createGain();
    sum.gain.value = 0.18;

    for (const freq of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq * pitchScale;
      osc.connect(sum);
      osc.start(when);
      osc.stop(when + decay + 0.05);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.72;
    noise.connect(noiseGain);
    noiseGain.connect(sum);
    noise.start(when);
    noise.stop(when + decay + 0.05);

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = cutoffHz;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vel * 0.44, when);
    env.gain.exponentialRampToValueAtTime(0.001, when + decay);

    sum.connect(hp);
    hp.connect(env);
    this.route(env, roomAmt);
  }

  private playTom(
    when: number,
    vel: number,
    startHz: number,
    endHz: number,
    decay: number
  ): void {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, when);
    osc.frequency.exponentialRampToValueAtTime(endHz, when + decay * 0.65);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.72, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + decay);

    osc.connect(gain);
    this.route(gain, 0.28);
    osc.start(when);
    osc.stop(when + decay + 0.03);
  }

  // --- Acoustic Cajón Synthesis ---
  private playCajonBass(when: number, vel: number, pitchScale: number): void {
    // Hollow wooden box thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(126 * pitchScale, when);
    osc.frequency.exponentialRampToValueAtTime(72 * pitchScale, when + 0.075);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(vel * 0.94, when + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.26);

    osc.connect(lp);
    lp.connect(gain);
    this.route(gain, 0.24);
    osc.start(when);
    osc.stop(when + 0.28);

    // Palm wood impact
    const knock = this.ctx.createBufferSource();
    knock.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 360;
    bp.Q.value = 1.8;
    const knockGain = this.ctx.createGain();
    knockGain.gain.setValueAtTime(vel * 0.34, when);
    knockGain.gain.exponentialRampToValueAtTime(0.001, when + 0.035);

    knock.connect(bp);
    bp.connect(knockGain);
    this.route(knockGain, 0.18);
    knock.start(when);
    knock.stop(when + 0.045);
  }

  private playCajonTone(when: number, vel: number, pitchScale: number): void {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(248 * pitchScale, when);
    osc.frequency.exponentialRampToValueAtTime(165 * pitchScale, when + 0.065);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 540;
    bp.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.62, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.15);

    osc.connect(bp);
    bp.connect(gain);
    this.route(gain, 0.26);
    osc.start(when);
    osc.stop(when + 0.17);
  }

  private playCajonSlap(when: number, vel: number, pitchScale: number): void {
    // Upper birch plate snap + internal snare wires
    const wood = this.ctx.createOscillator();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(340 * pitchScale, when);
    wood.frequency.exponentialRampToValueAtTime(195 * pitchScale, when + 0.04);

    const woodGain = this.ctx.createGain();
    woodGain.gain.setValueAtTime(vel * 0.48, when);
    woodGain.gain.exponentialRampToValueAtTime(0.001, when + 0.075);

    wood.connect(woodGain);
    this.route(woodGain, 0.26);
    wood.start(when);
    wood.stop(when + 0.09);

    const snare = this.ctx.createBufferSource();
    snare.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2850;
    bp.Q.value = 0.9;

    const snareGain = this.ctx.createGain();
    snareGain.gain.setValueAtTime(vel * 0.68, when);
    snareGain.gain.exponentialRampToValueAtTime(0.001, when + 0.13);

    snare.connect(bp);
    bp.connect(snareGain);
    this.route(snareGain, 0.3);
    snare.start(when);
    snare.stop(when + 0.15);
  }

  private playCajonBrush(when: number, vel: number, pitchScale: number): void {
    const brush = this.ctx.createBufferSource();
    brush.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3400 * pitchScale;
    bp.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.36, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.085);

    brush.connect(bp);
    bp.connect(gain);
    this.route(gain, 0.24);
    brush.start(when);
    brush.stop(when + 0.1);
  }

  private playCajonSide(when: number, vel: number, pitchScale: number): void {
    const tap = this.ctx.createOscillator();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(640 * pitchScale, when);
    tap.frequency.exponentialRampToValueAtTime(420 * pitchScale, when + 0.025);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1150;
    bp.Q.value = 2.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel * 0.42, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.042);

    tap.connect(bp);
    bp.connect(gain);
    this.route(gain, 0.22);
    tap.start(when);
    tap.stop(when + 0.055);
  }
}
