const SILENCE = 0.0001;
const START_OFFSET_SECONDS = 0.01;

type EnvelopeOptions = {
  /** 発音開始からの秒数。 */
  at?: number;
  dur: number;
  gain: number;
  attack?: number;
  /** 残響へ送る量。0 で残響なし。 */
  wet?: number;
};

type ToneOptions = EnvelopeOptions & {
  freq: number;
  /** 指定すると、鳴り終わりまでにこの高さへ滑らせる。 */
  to?: number;
  type?: OscillatorType;
  detune?: number;
  lowpass?: { from: number; to: number };
};

type NoiseOptions = EnvelopeOptions & {
  filter: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
};

/** 1 つの効果音。複数の音を重ねて鳴らし、途中でまとめて止められる。 */
export type Voice = {
  tone: (options: ToneOptions) => void;
  noise: (options: NoiseOptions) => void;
  stop: () => void;
};

export type Synth = {
  createVoice: () => Voice;
  setMuted: (isMuted: boolean) => void;
};

const createNoiseBuffer = (
  ctx: BaseAudioContext,
  seconds: number,
  getLevel: (progress: number) => number = () => 1,
) => {
  const buffer = ctx.createBuffer(
    1,
    Math.ceil(seconds * ctx.sampleRate),
    ctx.sampleRate,
  );
  const samples = buffer.getChannelData(0);

  for (let index = 0; index < samples.length; index += 1) {
    samples[index] =
      (Math.random() * 2 - 1) * getLevel(index / samples.length);
  }

  return buffer;
};

export const createSynth = (ctx: BaseAudioContext): Synth => {
  const master = ctx.createGain();
  // 大勢の音や派手な演出が重なっても割れないよう、最後に必ず抑える。
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.14;
  master.connect(limiter).connect(ctx.destination);

  const reverb = ctx.createConvolver();
  reverb.buffer = createNoiseBuffer(
    ctx,
    1.3,
    (progress) => (1 - progress) ** 3.2,
  );
  reverb.connect(master);

  const noiseBuffer = createNoiseBuffer(ctx, 2);

  const createVoice = (): Voice => {
    const startAt = ctx.currentTime + START_OFFSET_SECONDS;
    const output = ctx.createGain();
    const reverbSend = ctx.createGain();
    output.connect(master);
    reverbSend.connect(reverb);

    const connectEnvelope = (
      source: AudioScheduledSourceNode,
      tail: AudioNode,
      { at = 0, dur, gain, attack = 0.004, wet = 0 }: EnvelopeOptions,
    ) => {
      const from = startAt + at;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(SILENCE, from);
      envelope.gain.exponentialRampToValueAtTime(
        gain,
        from + Math.min(attack, dur * 0.9),
      );
      envelope.gain.exponentialRampToValueAtTime(SILENCE, from + dur);
      tail.connect(envelope).connect(output);

      if (wet > 0) {
        const send = ctx.createGain();
        send.gain.value = wet;
        envelope.connect(send).connect(reverbSend);
      }

      source.start(from);
      source.stop(from + dur + 0.02);
    };

    return {
      tone: ({ freq, to, type = "sine", detune = 0, lowpass, ...envelope }) => {
        const from = startAt + (envelope.at ?? 0);
        const oscillator = ctx.createOscillator();
        oscillator.type = type;
        oscillator.detune.value = detune;
        oscillator.frequency.setValueAtTime(freq, from);
        if (to) {
          oscillator.frequency.exponentialRampToValueAtTime(
            to,
            from + envelope.dur,
          );
        }

        let tail: AudioNode = oscillator;
        if (lowpass) {
          const filter = ctx.createBiquadFilter();
          filter.type = "lowpass";
          filter.frequency.setValueAtTime(lowpass.from, from);
          filter.frequency.exponentialRampToValueAtTime(
            lowpass.to,
            from + envelope.dur,
          );
          tail = oscillator.connect(filter);
        }

        connectEnvelope(oscillator, tail, envelope);
      },
      noise: ({ filter: type, freq, to, q = 0.8, ...envelope }) => {
        const from = startAt + (envelope.at ?? 0);
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.Q.value = q;
        filter.frequency.setValueAtTime(freq, from);
        if (to) {
          filter.frequency.exponentialRampToValueAtTime(
            to,
            from + envelope.dur,
          );
        }

        connectEnvelope(source, source.connect(filter), envelope);
      },
      stop: () => {
        for (const node of [output, reverbSend]) {
          node.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
        }
      },
    };
  };

  return {
    createVoice,
    setMuted: (isMuted) => {
      master.gain.setTargetAtTime(isMuted ? 0 : 1, ctx.currentTime, 0.015);
    },
  };
};
