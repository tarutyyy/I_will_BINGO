import { Modal } from "./Modal";
import { MAX_BINGO_NUMBER } from "../lib/game";

type NumberBoardModalProps = {
  drawnNumbers: number[];
  onClose: () => void;
};

const ALL_NUMBERS = Array.from(
  { length: MAX_BINGO_NUMBER },
  (_, index) => index + 1,
);

export const NumberBoardModal = ({
  drawnNumbers,
  onClose,
}: NumberBoardModalProps) => {
  const drawn = new Set(drawnNumbers);
  const latestNumber = drawnNumbers[drawnNumbers.length - 1];

  return (
    <Modal labelledBy="number-board-heading" onClose={onClose}>
      <h2 id="number-board-heading">出た番号</h2>
      <p className="modal-copy">
        {drawn.size}個出ました。残りは{MAX_BINGO_NUMBER - drawn.size}個です。
      </p>
      <ol className="number-board">
        {ALL_NUMBERS.map((value) => (
          <li
            key={value}
            className={[
              drawn.has(value) && "is-drawn",
              value === latestNumber && "is-latest",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {value}
            {drawn.has(value) ? <span className="sr-only">（出た）</span> : null}
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="secondary-button"
        data-sound="back"
        onClick={onClose}
      >
        カードに戻る
      </button>
    </Modal>
  );
};
