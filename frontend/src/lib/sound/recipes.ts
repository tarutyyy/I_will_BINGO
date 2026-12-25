import type { Voice } from "./synth";

const PENTATONIC = [0, 2, 4, 7, 9];

const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);

/**
 * 明るい音はすべてハ長調の五音音階から選ぶ。
 * 何人もの端末が同じ部屋でずれて鳴っても、濁らずに重なる。
 */
const pentatonic = (degree: number, base = 72) =>
  midi(base + 12 * Math.floor(degree / 5) + PENTATONIC[degree % 5]);

const thump = (voice: Voice, at: number, gain: number, from = 170) => {
  voice.tone({ at, freq: from, to: 44, dur: 0.34, gain });
  // 低音の出ないスマホのスピーカーでも、叩いた感じが残るようにする。
  voice.tone({
    at,
    freq: from * 3.4,
    to: from,
    type: "triangle",
    dur: 0.09,
    gain: gain * 0.5,
  });
  voice.noise({ at, dur: 0.03, gain: gain * 0.5, filter: "lowpass", freq: 2200 });
};

const cymbal = (voice: Voice, at: number, gain: number, dur = 1.1) => {
  voice.noise({ at, dur, gain, filter: "highpass", freq: 6200, wet: 0.4 });
};

const bell = (
  voice: Voice,
  at: number,
  freq: number,
  gain: number,
  dur = 0.7,
) => {
  voice.tone({ at, freq, dur, gain, wet: 0.35 });
  voice.tone({ at, freq: freq * 2.76, dur: dur * 0.4, gain: gain * 0.3 });
  voice.tone({ at, freq: freq * 5.4, dur: dur * 0.18, gain: gain * 0.14 });
};

const coin = (voice: Voice, at: number, degree: number, gain: number) => {
  voice.tone({
    at,
    freq: pentatonic(degree),
    type: "square",
    dur: 0.07,
    gain,
  });
  voice.tone({
    at: at + 0.06,
    freq: pentatonic(degree + 2),
    type: "square",
    dur: 0.34,
    gain,
    wet: 0.3,
  });
};

const brass = (
  voice: Voice,
  at: number,
  notes: number[],
  dur: number,
  gain: number,
) => {
  for (const note of notes) {
    for (const detune of [-7, 7]) {
      voice.tone({
        at,
        freq: midi(note),
        type: "sawtooth",
        detune,
        dur,
        gain: gain / notes.length,
        attack: 0.018,
        wet: 0.25,
        lowpass: { from: 3600, to: 900 },
      });
    }
  }
};

const arpeggio = (
  voice: Voice,
  at: number,
  degrees: number[],
  gap: number,
  gain: number,
) => {
  degrees.forEach((degree, index) => {
    bell(voice, at + index * gap, pentatonic(degree), gain, 0.45);
  });
};

/** 高い鈴を散らす。並びは固定で、毎回同じ心地よさにする。 */
const sparkle = (voice: Voice, at: number, count: number, gain: number) => {
  for (let index = 0; index < count; index += 1) {
    const degree = 10 + ((index * 7) % 9);
    bell(voice, at + index * 0.055, pentatonic(degree), gain, 0.4);
  }
};

const coinShower = (voice: Voice, at: number, count: number, gain: number) => {
  for (let index = 0; index < count; index += 1) {
    coin(voice, at + index * 0.075, 5 + ((index * 3) % 8), gain);
  }
};

const applause = (voice: Voice, at: number, dur: number, gain: number) => {
  const clapCount = Math.round(dur * 42);

  for (let index = 0; index < clapCount; index += 1) {
    const progress = index / clapCount;
    voice.noise({
      at: at + progress * dur + Math.random() * 0.03,
      dur: 0.045,
      gain: gain * (0.5 + Math.random() * 0.5) * (1 - progress * 0.8),
      filter: "bandpass",
      freq: 900 + Math.random() * 1500,
      q: 1.4,
      wet: 0.15,
    });
  }
};

const heartbeat = (voice: Voice, at: number) => {
  voice.tone({ at, freq: 78, to: 44, dur: 0.17, gain: 0.7 });
  voice.tone({ at: at + 0.17, freq: 66, to: 40, dur: 0.15, gain: 0.5 });
  for (const [delay, gain] of [
    [0, 0.34],
    [0.17, 0.24],
  ]) {
    voice.tone({
      at: at + delay,
      freq: 330,
      to: 150,
      type: "triangle",
      dur: 0.1,
      gain,
    });
  }
};

/** ボタンから data-sound で呼べる、引数のない音。 */
const uiRecipes = {
  tap: (voice: Voice) => {
    voice.tone({ freq: 560, to: 860, type: "triangle", dur: 0.075, gain: 0.5 });
    voice.noise({ dur: 0.016, gain: 0.25, filter: "highpass", freq: 3000 });
  },
  confirm: (voice: Voice) => {
    voice.tone({ freq: midi(79), type: "triangle", dur: 0.09, gain: 0.26 });
    voice.tone({
      at: 0.065,
      freq: midi(84),
      type: "triangle",
      dur: 0.2,
      gain: 0.28,
      wet: 0.25,
    });
    thump(voice, 0, 0.22);
  },
  back: (voice: Voice) => {
    voice.tone({ freq: midi(76), type: "triangle", dur: 0.08, gain: 0.22 });
    voice.tone({
      at: 0.06,
      freq: midi(69),
      type: "triangle",
      dur: 0.14,
      gain: 0.22,
    });
  },
  /** 次の番号を引くレバー。 */
  lever: (voice: Voice) => {
    voice.noise({ dur: 0.05, gain: 0.4, filter: "bandpass", freq: 1500, q: 2 });
    voice.noise({
      at: 0.09,
      dur: 0.06,
      gain: 0.5,
      filter: "bandpass",
      freq: 900,
      q: 2,
    });
    thump(voice, 0.09, 0.45, 220);
  },
  skip: (voice: Voice) => {
    voice.noise({
      dur: 0.2,
      gain: 0.7,
      attack: 0.06,
      filter: "bandpass",
      freq: 600,
      to: 3200,
      q: 1.2,
    });
    voice.tone({ freq: 330, to: 560, type: "triangle", dur: 0.12, gain: 0.26 });
  },
  cardSelect: (voice: Voice) => {
    voice.noise({
      dur: 0.3,
      gain: 0.2,
      filter: "bandpass",
      freq: 3200,
      to: 9000,
      q: 3,
    });
    for (const freq of [2093, 3140, 4710]) {
      voice.tone({ at: 0.03, freq, dur: 0.55, gain: 0.07, wet: 0.5 });
    }
    thump(voice, 0, 0.35);
  },
  fateSubmit: (voice: Voice) => {
    thump(voice, 0, 0.8, 210);
    voice.noise({
      dur: 0.5,
      gain: 0.3,
      filter: "lowpass",
      freq: 2600,
      to: 200,
      wet: 0.5,
    });
    brass(voice, 0.02, [48, 55, 60, 63], 0.6, 0.4);
  },
};

const gameRecipes = {
  error: (voice: Voice) => {
    for (const at of [0, 0.12]) {
      voice.tone({
        at,
        freq: 156,
        type: "square",
        dur: 0.1,
        gain: 0.2,
        lowpass: { from: 1200, to: 700 },
      });
    }
  },
  success: (voice: Voice) => arpeggio(voice, 0, [5, 7, 10], 0.06, 0.16),
  /** 参加者が増えるほど高くなる。 */
  join: (voice: Voice, playerCount: number) => {
    const degree = Math.min(playerCount, 10);
    voice.tone({ freq: 300, to: 620, dur: 0.09, gain: 0.24 });
    bell(voice, 0.07, pentatonic(degree), 0.24);
  },
  ready: (voice: Voice, readyCount: number) => {
    coin(voice, 0, Math.min(readyCount, 10), 0.17);
  },
  allReady: (voice: Voice) => {
    arpeggio(voice, 0, [0, 2, 3, 5, 7, 8, 10], 0.055, 0.18);
    cymbal(voice, 0.32, 0.1);
  },
  gameStart: (voice: Voice) => {
    for (let index = 0; index < 12; index += 1) {
      voice.noise({
        at: index * 0.045,
        dur: 0.05,
        gain: 0.08 + index * 0.022,
        filter: "bandpass",
        freq: 1900,
        q: 0.7,
      });
    }
    thump(voice, 0.55, 0.6);
    brass(voice, 0.55, [60, 64, 67], 0.16, 0.5);
    thump(voice, 0.75, 0.8);
    brass(voice, 0.75, [60, 67, 72, 76], 0.85, 0.75);
    cymbal(voice, 0.75, 0.24, 1.3);
    sparkle(voice, 0.82, 7, 0.07);
  },
  drawRoll: (voice: Voice, tickTimes: number[], hasTension: boolean) => {
    const lastIndex = Math.max(1, tickTimes.length - 1);
    const duration = tickTimes[tickTimes.length - 1] ?? 0;

    tickTimes.forEach((at, index) => {
      const progress = index / lastIndex;
      voice.tone({
        at,
        freq: 430 * 2 ** (progress * 1.6),
        type: "triangle",
        dur: 0.05 + progress * 0.07,
        gain: 0.16 + progress * 0.2,
      });
      voice.noise({
        at,
        dur: 0.016,
        gain: 0.14,
        filter: "bandpass",
        freq: 3400,
        q: 1.5,
      });
    });

    for (let at = 0; at < duration; at += 0.05) {
      voice.noise({
        at,
        dur: 0.05,
        gain: 0.03 + (at / duration) * 0.06,
        filter: "bandpass",
        freq: 1700,
        q: 0.6,
      });
    }

    if (!hasTension || duration < 0.6) return;

    for (let at = 0.05; at < duration - 0.2; at += 0.55) heartbeat(voice, at);
    voice.tone({
      freq: midi(48),
      to: midi(72),
      type: "sawtooth",
      dur: duration + 0.1,
      attack: duration * 0.9,
      gain: 0.12,
      lowpass: { from: 260, to: 2600 },
    });
  },
  settle: (voice: Voice) => {
    thump(voice, 0, 0.8);
    bell(voice, 0, pentatonic(5), 0.2);
    cymbal(voice, 0, 0.1, 0.5);
  },
  /** 自分のカードに番号があったとき。押したくなる合図なので派手に鳴らす。 */
  hit: (voice: Voice) => {
    for (const at of [0.14, 0.23]) {
      voice.tone({
        at,
        freq: 620,
        to: 2500,
        type: "sawtooth",
        dur: 0.085,
        gain: 0.13,
        lowpass: { from: 2400, to: 6000 },
      });
    }
    [0, 2, 3, 5, 7, 8, 10].forEach((degree, index) => {
      const at = 0.32 + index * 0.042;
      voice.tone({
        at,
        freq: pentatonic(degree),
        type: "square",
        dur: 0.08,
        gain: 0.09,
        wet: 0.2,
      });
      bell(voice, at, pentatonic(degree), 0.13, 0.5);
    });
    cymbal(voice, 0.6, 0.12, 0.7);
  },
  miss: (voice: Voice) => {
    voice.tone({ at: 0.16, freq: 392, to: 330, type: "triangle", dur: 0.14, gain: 0.32 });
    voice.tone({ at: 0.27, freq: 294, to: 220, type: "triangle", dur: 0.22, gain: 0.32 });
  },
  /** マスに穴を開ける。開けた数が増えるほどコインの音程が上がっていく。 */
  punch: (voice: Voice, openedCount: number) => {
    voice.noise({
      dur: 0.07,
      gain: 0.75,
      attack: 0.001,
      filter: "bandpass",
      freq: 4200,
      to: 700,
      q: 0.7,
    });
    thump(voice, 0, 0.7, 260);
    coin(voice, 0.05, Math.min(openedCount, 12), 0.15);
    sparkle(voice, 0.14, 4, 0.06);
  },
  otherActed: (voice: Voice) => {
    voice.tone({ freq: 740, to: 980, type: "triangle", dur: 0.07, gain: 0.22 });
  },
  /** ほかの人も含めてゲージが溜まったとき。溜まり具合で高くなる。 */
  gauge: (voice: Voice, ratio: number) => {
    const from = 320 * 2 ** (ratio * 1.6);
    voice.tone({
      at: 0.16,
      freq: from,
      to: from * 1.7,
      type: "triangle",
      dur: 0.2,
      attack: 0.05,
      gain: 0.15,
      wet: 0.3,
    });
  },
  gaugeFull: (voice: Voice) => {
    voice.tone({
      at: 0.1,
      freq: 160,
      to: 1700,
      type: "sawtooth",
      dur: 0.62,
      attack: 0.5,
      gain: 0.22,
      wet: 0.3,
      lowpass: { from: 500, to: 5200 },
    });
    thump(voice, 0.72, 0.8);
    brass(voice, 0.72, [57, 64, 69, 76], 0.7, 0.5);
    sparkle(voice, 0.74, 9, 0.09);
  },
  otherReach: (voice: Voice) => {
    for (const at of [0.1, 0.23]) {
      bell(voice, at, midi(88), 0.17, 0.3);
      bell(voice, at, midi(83), 0.11, 0.3);
    }
  },
  reach: (voice: Voice, reachCount: number) => {
    thump(voice, 0.16, 0.85);
    brass(voice, 0.16, [57, 60, 64, 69], 0.2, 0.6);
    thump(voice, 0.36, 0.95);
    brass(voice, 0.36, [60, 64, 67, 72], 0.7, 0.8);
    cymbal(voice, 0.36, 0.2);
    const alertCount = 4 + Math.min(reachCount, 4) * 2;
    for (let index = 0; index < alertCount; index += 1) {
      voice.tone({
        at: 0.42 + index * 0.075,
        freq: midi(index % 2 === 0 ? 88 : 93),
        type: "square",
        dur: 0.07,
        gain: 0.075,
        wet: 0.2,
      });
    }
  },
  bingo: (voice: Voice) => {
    thump(voice, 0.16, 1);
    brass(voice, 0.16, [60, 64, 67, 72, 76], 1.3, 0.95);
    cymbal(voice, 0.16, 0.26, 1.6);
    coinShower(voice, 0.3, 18, 0.085);
    sparkle(voice, 0.4, 16, 0.06);
  },
  fateIntro: (voice: Voice) => {
    voice.noise({
      dur: 0.27,
      attack: 0.24,
      gain: 0.35,
      filter: "bandpass",
      freq: 300,
      to: 3800,
    });
    voice.tone({ at: 0.26, freq: 96, to: 34, dur: 1.2, gain: 0.55 });
    thump(voice, 0.26, 0.8);
    voice.noise({
      at: 0.26,
      dur: 0.9,
      gain: 0.45,
      filter: "lowpass",
      freq: 1800,
      to: 120,
      wet: 0.6,
    });
    brass(voice, 0.26, [48, 54, 60, 63], 1.2, 0.95);
    // カードが配られるタイミング。
    for (const at of [0.92, 1.04]) {
      voice.noise({
        at,
        dur: 0.12,
        attack: 0.04,
        gain: 0.32,
        filter: "bandpass",
        freq: 1100,
        to: 4200,
        q: 1.4,
      });
    }
  },
  shiftStart: (voice: Voice) => {
    thump(voice, 0, 0.6, 200);
    voice.tone({ freq: midi(57), type: "square", dur: 0.12, gain: 0.08 });
  },
  shiftMove: (voice: Voice, tickTimes: number[], isForward: boolean) => {
    const lastIndex = Math.max(1, tickTimes.length - 1);
    const duration = tickTimes[tickTimes.length - 1] ?? 0;

    tickTimes.forEach((at, index) => {
      const progress = index / lastIndex;
      const height = isForward ? progress : 1 - progress;
      voice.tone({
        at,
        freq: 380 * 2 ** (height * 1.7),
        type: "triangle",
        dur: 0.045,
        gain: 0.2,
      });
    });
    voice.noise({
      dur: duration + 0.1,
      attack: 0.1,
      gain: 0.16,
      filter: "bandpass",
      freq: isForward ? 500 : 3000,
      to: isForward ? 3000 : 500,
      q: 1.4,
    });
  },
  shiftLand: (voice: Voice, order: number) => {
    thump(voice, 0, 0.55);
    bell(voice, 0, pentatonic(Math.min(order, 9)), 0.2, 0.5);
  },
  fateSettled: (voice: Voice) => {
    thump(voice, 0, 1);
    cymbal(voice, 0, 0.2);
    brass(voice, 0, [48, 55, 60, 64, 67], 0.7, 0.6);
  },
  win: (voice: Voice) => {
    const melody: Array<[at: number, notes: number[], dur: number]> = [
      [0, [67, 64, 60], 0.13],
      [0.14, [67, 64, 60], 0.13],
      [0.28, [67, 64, 60], 0.13],
      [0.42, [72, 67, 64], 0.36],
      [0.8, [69, 65, 60], 0.18],
      [1, [71, 67, 62], 0.18],
      [1.2, [76, 72, 67, 60], 1.5],
    ];
    for (const [at, notes, dur] of melody) brass(voice, at, notes, dur, 0.8);
    for (const at of [0, 0.42, 1.2]) thump(voice, at, 0.8);
    cymbal(voice, 0.42, 0.14);
    cymbal(voice, 1.2, 0.28, 1.8);
    coinShower(voice, 1.3, 20, 0.07);
    sparkle(voice, 1.35, 18, 0.05);
    applause(voice, 1.3, 2.6, 0.2);
  },
  /** ほかの人の優勝。負けた側も次をやりたくなるよう、明るく締める。 */
  lose: (voice: Voice) => {
    brass(voice, 0, [60, 64, 67], 0.2, 0.5);
    brass(voice, 0.24, [57, 60, 65], 0.2, 0.5);
    brass(voice, 0.48, [59, 62, 67], 0.2, 0.5);
    brass(voice, 0.74, [60, 64, 67, 72], 1, 0.6);
    thump(voice, 0.74, 0.6);
    applause(voice, 0.7, 2.2, 0.2);
  },
  nudge: (voice: Voice) => {
    bell(voice, 0, midi(88), 0.2, 0.6);
    bell(voice, 0.2, midi(84), 0.2, 0.8);
  },
};

export const recipes = { ...uiRecipes, ...gameRecipes };

export type UiSoundName = keyof typeof uiRecipes;

export const isUiSoundName = (name: string): name is UiSoundName =>
  Object.hasOwn(uiRecipes, name);
