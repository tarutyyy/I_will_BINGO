import { useEffect, useEffectEvent, useState } from "react";
import type { CSSProperties } from "react";

import { getNextNumber, prefersReducedMotion } from "../lib/game";
import { playSound } from "../lib/sound";
import { REEL_CSS_EASING, getTickTimes } from "../lib/sound/timing";
import type { CurrentEvent, ResolvedEventSegment } from "../types/game";

const STEP_LEAD_MS = 520;
const STEP_GAP_MS = 180;
const MAX_MOVE_MS = 1700;
const MAX_TOTAL_MS = 9000;

const buildTrackValues = ({ from, to, direction }: ResolvedEventSegment) => {
  const values = [from];

  while (values[values.length - 1] !== to) {
    values.push(getNextNumber(values[values.length - 1], direction));
  }

  return values;
};

const buildSchedule = (event: CurrentEvent) => {
  const steps = [...event.resolvedTimeline]
    .sort((left, right) => left.order - right.order)
    .map((segment) => ({
      segment,
      leadMs: STEP_LEAD_MS,
      moveMs: prefersReducedMotion()
        ? 0
        : Math.min(MAX_MOVE_MS, 480 + Math.abs(segment.selectedStep) * 32),
      gapMs: STEP_GAP_MS,
    }));
  const totalMs = steps.reduce(
    (sum, step) => sum + step.leadMs + step.moveMs + step.gapMs,
    0,
  );
  // 人数ぶんの区間を順に再生するので、大人数では全体を縮めて待ち時間を抑える。
  const scale = Math.min(1, MAX_TOTAL_MS / totalMs);

  return steps.map(({ segment, leadMs, moveMs, gapMs }) => ({
    segment,
    leadMs: leadMs * scale,
    moveMs: moveMs * scale,
    gapMs: gapMs * scale,
  }));
};

type ScheduledStep = ReturnType<typeof buildSchedule>[number];

type EventReelProps = {
  event: CurrentEvent;
  onSegmentStart: (segment: ResolvedEventSegment) => void;
  onComplete: () => void;
};

/**
 * 運命改変の番号遷移。マウント時の結果だけで最後まで再生する。
 * 再生中もほかのプレイヤーの操作で room が更新されるため、
 * 更新後の event に合わせてタイマーを張り直してはいけない。
 */
export const EventReel = ({
  event,
  onSegmentStart,
  onComplete,
}: EventReelProps) => {
  const [steps] = useState(() => buildSchedule(event));
  const [restingNumber, setRestingNumber] = useState(event.startNumber);
  const [movingStep, setMovingStep] = useState<ScheduledStep | null>(null);
  const handleSegmentStart = useEffectEvent(onSegmentStart);
  const handleComplete = useEffectEvent(onComplete);

  useEffect(() => {
    const timeoutIds: number[] = [];
    let elapsed = 0;
    let stopMoveSound = () => {};
    const schedule = (action: () => void) => {
      timeoutIds.push(window.setTimeout(action, elapsed));
    };

    for (const step of steps) {
      schedule(() => {
        playSound("shiftStart");
        handleSegmentStart(step.segment);
      });
      elapsed += step.leadMs;
      schedule(() => {
        stopMoveSound = playSound(
          "shiftMove",
          getTickTimes(Math.abs(step.segment.selectedStep), step.moveMs),
          step.segment.direction === "clockwise",
        );
        setMovingStep(step);
      });
      elapsed += step.moveMs;
      schedule(() => {
        playSound("shiftLand", step.segment.order);
        setRestingNumber(step.segment.to);
        setMovingStep(null);
      });
      elapsed += step.gapMs;
    }

    schedule(() => handleComplete());

    return () => {
      stopMoveSound();
      timeoutIds.forEach((id) => window.clearTimeout(id));
    };
  }, [steps]);

  if (!movingStep) {
    return (
      <div className="reel-window">
        <span className="reel-value">{restingNumber}</span>
      </div>
    );
  }

  const { segment, moveMs } = movingStep;
  const isBackward = segment.direction === "counterclockwise";
  const values = buildTrackValues(segment);
  if (isBackward) values.reverse();

  return (
    <div className="reel-window">
      <div
        key={segment.order}
        className={`event-reel-track ${isBackward ? "is-backward" : ""}`}
        aria-hidden="true"
        style={
          {
            "--reel-steps": values.length - 1,
            "--reel-duration": `${moveMs}ms`,
            "--reel-easing": REEL_CSS_EASING,
          } as CSSProperties
        }
      >
        {values.map((value) => (
          <span key={value} className="reel-value">
            {value}
          </span>
        ))}
      </div>
    </div>
  );
};
