import { useEffect, useEffectEvent, useState } from "react";
import type { CSSProperties } from "react";

import { getNextNumber, prefersReducedMotion } from "../lib/game";
import { playSound } from "../lib/sound";
import { REEL_CSS_EASING, getTickTimes } from "../lib/sound/timing";

const SPIN_STEPS = 20;
const SPIN_DURATION_MS = 1900;
const REDUCED_DURATION_MS = 200;

const buildSpinSequence = (targetNumber: number) => {
  const sequence = [targetNumber];

  for (let step = 0; step < SPIN_STEPS; step += 1) {
    sequence.unshift(getNextNumber(sequence[0], "counterclockwise"));
  }

  return sequence;
};

type DrawReelProps = {
  targetNumber: number;
  /** 自分がリーチのとき、心音を重ねる。 */
  hasTension: boolean;
  onSettled: () => void;
};

/** マウントされるたびに 1 回だけ回る。次の抽選では key を変えて作り直す。 */
export const DrawReel = ({
  targetNumber,
  hasTension,
  onSettled,
}: DrawReelProps) => {
  const [sequence] = useState(() => buildSpinSequence(targetNumber));
  const [durationMs] = useState(() =>
    prefersReducedMotion() ? REDUCED_DURATION_MS : SPIN_DURATION_MS,
  );
  const handleSettled = useEffectEvent(onSettled);
  const playRoll = useEffectEvent(() =>
    playSound("drawRoll", getTickTimes(SPIN_STEPS, durationMs), hasTension),
  );

  useEffect(() => {
    const stopRoll = playRoll();
    const timeoutId = window.setTimeout(() => handleSettled(), durationMs);

    return () => {
      stopRoll();
      window.clearTimeout(timeoutId);
    };
  }, [durationMs]);

  return (
    <div className="reel-window">
      <div
        className="draw-reel-track"
        aria-hidden="true"
        style={
          {
            "--reel-steps": sequence.length - 1,
            "--reel-duration": `${durationMs}ms`,
            "--reel-easing": REEL_CSS_EASING,
          } as CSSProperties
        }
      >
        {sequence.map((value) => (
          <span key={value} className="reel-value">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
};
