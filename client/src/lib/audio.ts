import type { TrailerAudioRecipe } from '../../../shared/types';

function midiToFreq(m: number) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function noiseBuf(ctx: AudioContext, sec: number, channels = 1, decay = 0) {
  const buf = ctx.createBuffer(channels, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const data = buf.getChannelData(ch);
    let x = ch === 0 ? 0x2468ace1 : 0x13579bdf;
    for (let i = 0; i < data.length; i++) {
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      const sample = ((x >>> 0) / 0xffffffff) * 2 - 1;
      data[i] = decay > 0 ? sample * Math.pow(1 - i / data.length, decay) : sample;
    }
  }
  return buf;
}

export class TrailerAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private nodes: AudioNode[] = [];

  private tone(
    ctx: AudioContext,
    dest: AudioNode,
    type: OscillatorType,
    freq: number,
    start: number,
    dur: number,
    gain: number,
    opts: { detune?: number; endFreq?: number; atk?: number; lp?: [number, number] } = {}
  ) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (opts.endFreq) osc.frequency.exponentialRampToValueAtTime(opts.endFreq, start + dur * 0.85);
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, start);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gain, start + Math.min(opts.atk ?? 0.02, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    if (opts.lp) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(opts.lp[0], start);
      lp.frequency.exponentialRampToValueAtTime(opts.lp[1], start + dur * 0.45);
      lp.frequency.exponentialRampToValueAtTime(opts.lp[0], start + dur);
      osc.connect(lp);
      lp.connect(g);
    } else {
      osc.connect(g);
    }

    g.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.04);
    this.nodes.push(osc);
  }

  public start(
    recipe: TrailerAudioRecipe,
    totalDur: number,
    opts: { muted?: boolean; captureOnly?: boolean } = {}
  ): MediaStream | null {
    this.stop();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;

    const master = ctx.createGain();
    const vol = opts.captureOnly ? 0.8 : opts.muted ? 0 : 0.65;
    this.masterGain = master;

    const t0 = ctx.currentTime + 0.04;
    const endT = t0 + totalDur;
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.linearRampToValueAtTime(vol, t0 + 0.25);
    master.gain.setValueAtTime(vol, Math.max(t0 + 0.3, endT - 0.55));
    master.gain.linearRampToValueAtTime(0.0001, endT);

    const dry = ctx.createGain();
    dry.gain.value = 0.8;
    comp.connect(dry);
    dry.connect(master);

    const rev = ctx.createConvolver();
    rev.buffer = noiseBuf(ctx, 1.6, 2, 3.0);
    const revLp = ctx.createBiquadFilter();
    revLp.type = 'lowpass';
    revLp.frequency.value = 2200;
    const revGain = ctx.createGain();
    revGain.gain.value = 0.26;
    comp.connect(rev);
    rev.connect(revLp);
    revLp.connect(revGain);
    revGain.connect(master);

    let stream: MediaStream | null = null;
    if (opts.captureOnly) {
      const dest = ctx.createMediaStreamDestination();
      master.connect(dest);
      stream = dest.stream;
    } else {
      master.connect(ctx.destination);
    }

    const nBuf = noiseBuf(ctx, 1.2);
    const stepDur = 60 / recipe.bpm / 2;
    const steps = Math.ceil(totalDur / stepDur);

    const scaleMidi = (deg: number, oct = 0) => {
      const len = recipe.scaleIntervals.length;
      return recipe.rootMidi + recipe.scaleIntervals[((deg % len) + len) % len] + (oct + Math.floor(deg / len)) * 12;
    };

    for (let s = 0; s < steps; s += 8) {
      const deg = recipe.chordProgression[Math.floor(s / 8) % recipe.chordProgression.length];
      const st = t0 + s * stepDur;
      const dur = Math.min(8 * stepDur, endT - st);
      if (dur <= 0.1) break;
      this.tone(ctx, comp, 'triangle', midiToFreq(scaleMidi(deg, 1)), st, dur, 0.12, { atk: 0.35, lp: [500, 950] });
      this.tone(ctx, comp, 'triangle', midiToFreq(scaleMidi(deg + 4, 1)), st, dur, 0.11, { atk: 0.35, lp: [500, 950] });
      this.tone(ctx, comp, 'sine', midiToFreq(scaleMidi(deg, 0)), st, dur, 0.24, { atk: 0.12 });
    }

    for (let rep = 0; rep < Math.ceil(steps / 16); rep++) {
      for (const n of recipe.melodyNotes) {
        if (rep * 16 + n.step >= steps) continue;
        const st = t0 + (rep * 16 + n.step) * stepDur;
        const dur = Math.min(Math.max(0.35, n.durationSteps * stepDur), endT - st);
        if (dur <= 0.08) continue;
        const freq = midiToFreq(scaleMidi(n.degree, n.octaveOffset + 1));
        this.tone(ctx, comp, 'sine', freq, st, dur, 0.15 * n.velocity);
        this.tone(ctx, comp, 'triangle', freq * 2, st, Math.min(0.25, dur), 0.03 * n.velocity);
      }
    }

    for (let s = 0; s < steps; s += 2) {
      const st = t0 + s * stepDur;
      if (st < endT - 0.15 && recipe.kickPattern[s % 16]) {
        this.tone(ctx, comp, 'sine', 110, st, 0.24, 0.32, { endFreq: 42, atk: 0.005 });
      }
    }

    for (const cue of recipe.impacts) {
      const st = t0 + cue.time;
      if (st >= endT - 0.1) continue;
      if (cue.type === 'braaam') {
        const f = midiToFreq(recipe.rootMidi - 12);
        this.tone(ctx, comp, 'sawtooth', f, st, 1.35, 0.14 * cue.intensity, { detune: -6, atk: 0.08, lp: [150, 780] });
        this.tone(ctx, comp, 'sawtooth', f, st, 1.35, 0.14 * cue.intensity, { detune: 6, atk: 0.08, lp: [150, 780] });
      } else if (cue.type === 'boom') {
        this.tone(ctx, comp, 'sine', 88, st, 0.7, 0.45 * cue.intensity, { endFreq: 30, atk: 0.005 });
      } else {
        const src = ctx.createBufferSource();
        src.buffer = nBuf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.5;
        bp.frequency.setValueAtTime(200, st);
        bp.frequency.exponentialRampToValueAtTime(1600, st + 0.52);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, st);
        g.gain.exponentialRampToValueAtTime(0.14 * cue.intensity, st + 0.5);
        g.gain.linearRampToValueAtTime(0.0001, st + 0.56);
        src.connect(bp);
        bp.connect(g);
        g.connect(comp);
        src.start(st);
        src.stop(st + 0.58);
        this.nodes.push(src);
      }
    }
    return stream;
  }

  public setMuted(muted: boolean) {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.03);
    }
  }

  public stop() {
    for (const n of this.nodes) {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // node already ended
      }
    }
    this.nodes = [];
    this.masterGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
