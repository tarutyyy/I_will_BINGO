type Easing = readonly [x1: number, y1: number, x2: number, y2: number];

/**
 * 一定の割合で減速する曲線。最後の数個で間隔が目に見えて開き、焦らしになる。
 * リールの見た目と音は、どちらもこの曲線から作る。
 */
const REEL_EASING: Easing = [0.333, 0.667, 0.667, 1];

const MIN_TICK_GAP_SECONDS = 0.024;

export const REEL_CSS_EASING = `cubic-bezier(${REEL_EASING.join(", ")})`;

const bezier = (time: number, first: number, second: number) =>
  3 * (1 - time) ** 2 * time * first +
  3 * (1 - time) * time ** 2 * second +
  time ** 3;

const getTimeAtProgress = (progress: number) => {
  const [x1, y1, x2, y2] = REEL_EASING;
  let low = 0;
  let high = 1;

  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (bezier(middle, y1, y2) < progress) low = middle;
    else high = middle;
  }

  return bezier(low, x1, x2);
};

/** 番号が 1 つ送られるたびの時刻（秒）。速すぎて聞き分けられない分は間引く。 */
export const getTickTimes = (stepCount: number, durationMs: number) => {
  const times: number[] = [];

  for (let step = 0; step < stepCount; step += 1) {
    const time =
      (getTimeAtProgress((step + 0.5) / stepCount) * durationMs) / 1000;
    const previous = times[times.length - 1] ?? -1;
    if (time - previous >= MIN_TICK_GAP_SECONDS) times.push(time);
  }

  return times;
};
