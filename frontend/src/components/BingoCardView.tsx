import type { CSSProperties } from "react";

import type { BingoCell, PlayerSummary } from "../types/game";

type BingoCardViewProps = {
  player: PlayerSummary | null;
  color: string;
  /** いま開けられるマス。なければ null。 */
  targetPositionId?: number | null;
  reachPositions?: Set<number>;
  winningPositions?: Set<number>;
  isBusy?: boolean;
  onAct?: () => void;
};

export const BingoCardView = ({
  player,
  color,
  targetPositionId = null,
  reachPositions,
  winningPositions,
  isBusy = false,
  onAct,
}: BingoCardViewProps) => {
  if (!player?.card) {
    return <p className="empty-state">カードはまだ配布されていません。</p>;
  }

  const bingoCount = player.bingoCount ?? 0;
  const reachCount = player.reachCount ?? 0;

  const renderCell = (cell: BingoCell) => {
    const isTarget = targetPositionId === cell.positionId;
    const isReach = !isTarget && reachPositions?.has(cell.positionId);
    const isWinning = winningPositions?.has(cell.positionId);
    const className = [
      "card-cell",
      cell.isOpened && "opened",
      cell.isFree && "free",
      isTarget && "target",
      isReach && "reach",
      isWinning && "winning",
    ]
      .filter(Boolean)
      .join(" ");
    const label = cell.isFree ? "FREE" : cell.value;

    if (isTarget) {
      return (
        <button
          key={cell.positionId}
          type="button"
          className={className}
          data-sound="none"
          disabled={isBusy}
          onClick={onAct}
          aria-label={`${label} のマスを開ける`}
        >
          {label}
        </button>
      );
    }

    return (
      <div key={cell.positionId} className={className}>
        {label}
        {cell.isOpened ? <span className="sr-only">（開封済み）</span> : null}
        {isReach ? <span className="sr-only">（リーチ）</span> : null}
      </div>
    );
  };

  return (
    <div className="ticket" style={{ "--player": color } as CSSProperties}>
      <div className="ticket-header">
        <strong>{player.name}</strong>
        <span className={`ticket-count ${reachCount > 0 ? "is-reach" : ""}`}>
          リーチ <b>{reachCount}</b>
        </span>
        <span className={`ticket-count ${bingoCount > 0 ? "is-bingo" : ""}`}>
          ビンゴ <b>{bingoCount}</b>
        </span>
      </div>
      <div className="bingo-card">{player.card.cells.map(renderCell)}</div>
    </div>
  );
};
