import { useEffect, useEffectEvent, useState } from "react";
import type { CSSProperties } from "react";

import { getNextNumber, prefersReducedMotion } from "../lib/game";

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
  onSettled: () => void;
};

/** マウントされるたびに 1 回だけ回る。次の抽選では key を変えて作り直す。 */
export const DrawReel = ({ targetNumber, onSettled }: DrawReelProps) => {
  const [sequence] = useState(() => buildSpinSequence(targetNumber));
  const [durationMs] = useState(() =>
    prefersReducedMotion() ? REDUCED_DURATION_MS : SPIN_DURATION_MS,
  );
  const handleSettled = useEffectEvent(onSettled);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => handleSettled(), durationMs + 60);
    return () => window.clearTimeout(timeoutId);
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
