import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

import { Modal } from "./Modal";
import { formatStep } from "../lib/game";
import { playSound } from "../lib/sound";
import type { EventChoice, EventDirection } from "../types/game";

type EventChoiceModalProps = {
  eventChoice: EventChoice | null;
  drawnNumber: number | null;
  hasSubmitted: boolean;
  waitingFor: string;
  isBusy: boolean;
  onSubmit: (direction: EventDirection) => void;
};

export const EventChoiceModal = ({
  eventChoice,
  drawnNumber,
  hasSubmitted,
  waitingFor,
  isBusy,
  onSubmit,
}: EventChoiceModalProps) => {
  const [selectedDirection, setSelectedDirection] =
    useState<EventDirection | null>(null);

  useEffect(() => playSound("fateIntro"), []);

  const renderAction = () => {
    if (hasSubmitted) {
      return (
        <p className="status-pill" role="status">
          {waitingFor}を待っています
        </p>
      );
    }

    return (
      <button
        type="button"
        className="primary-button"
        data-sound="fateSubmit"
        onClick={() => {
          if (selectedDirection) onSubmit(selectedDirection);
        }}
        disabled={isBusy || selectedDirection === null}
      >
        {selectedDirection ? "運命を変える" : "カードを1枚選んでください"}
      </button>
    );
  };

  return (
    <Modal labelledBy="event-modal-heading" className="event-modal">
      <h2 id="event-modal-heading">
        運命に
        <br />
        抗え!
      </h2>
      <div className="event-details">
        <p className="modal-copy">
          全員が選んだ数だけ <strong>{drawnNumber}</strong> が動きます
        </p>
        <div className="event-choice-grid">
          {eventChoice?.options.map((option, index) => (
            <button
              key={option.direction}
              type="button"
              className="event-choice-card"
              data-sound="cardSelect"
              style={{ "--index": index } as CSSProperties}
              onClick={() => setSelectedDirection(option.direction)}
              disabled={isBusy || hasSubmitted}
              aria-pressed={selectedDirection === option.direction}
            >
              <span className="event-choice-value">
                {formatStep(option.step)}
              </span>
              <span>{option.step > 0 ? "進める" : "戻す"}</span>
            </button>
          ))}
        </div>
        {eventChoice ? (
          renderAction()
        ) : (
          <p className="status-pill" role="status">
            カードを配っています
          </p>
        )}
      </div>
    </Modal>
  );
};
