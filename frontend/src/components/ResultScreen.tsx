import { useEffect } from "react";
import type { CSSProperties } from "react";

import { BingoCardView } from "./BingoCardView";
import { getHighlightedCellSet, getPlayerColor } from "../lib/game";
import { playSound } from "../lib/sound";
import type { PlayerSummary, Room } from "../types/game";

type ResultScreenProps = {
  room: Room;
  currentPlayer: PlayerSummary | null;
  resultHeadline: string;
  winners: PlayerSummary[];
  onReturnToTitle: () => void;
};

const CONFETTI_COUNT = 36;

const countOpened = (player: PlayerSummary) =>
  player.card?.cells.filter((cell) => cell.isOpened).length ?? 0;

const compareStanding = (left: PlayerSummary, right: PlayerSummary) =>
  (right.bingoCount ?? 0) - (left.bingoCount ?? 0) ||
  (right.reachCount ?? 0) - (left.reachCount ?? 0) ||
  countOpened(right) - countOpened(left);

export const ResultScreen = ({
  room,
  currentPlayer,
  resultHeadline,
  winners,
  onReturnToTitle,
}: ResultScreenProps) => {
  const isWinner = winners.some((winner) => winner.id === currentPlayer?.id);
  const standings = [...room.players].sort(compareStanding);

  useEffect(() => playSound(isWinner ? "win" : "lose"), [isWinner]);

  return (
    <main className="screen result-screen">
      {winners.length > 0 ? (
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: CONFETTI_COUNT }, (_, index) => (
            <i key={index} style={{ "--index": index } as CSSProperties} />
          ))}
        </div>
      ) : null}

      <div className="result-scroll">
        <header className="result-header">
          <p>
            {isWinner
              ? "おめでとうございます"
              : `${room.currentSession.round}ラウンドで決着`}
          </p>
          <h1>{resultHeadline}</h1>
        </header>

        {winners.map((winner) => (
          <BingoCardView
            key={winner.id}
            player={winner}
            color={getPlayerColor(room, winner.id)}
            winningPositions={getHighlightedCellSet(winner.card)}
          />
        ))}

        <section className="paper roster-panel">
          <h2>みんなの結果</h2>
          <ul className="roster">
            {standings.map((player) => (
              <li
                key={player.id}
                style={
                  {
                    "--player": getPlayerColor(room, player.id),
                  } as CSSProperties
                }
              >
                <span className="player-ball" aria-hidden="true">
                  {[...player.name][0]}
                </span>
                <span className="roster-name">
                  <strong>{player.name}</strong>
                  {player.id === currentPlayer?.id ? <i>あなた</i> : null}
                </span>
                <span className="roster-score">
                  ビンゴ {player.bingoCount ?? 0}・リーチ{" "}
                  {player.reachCount ?? 0}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <footer className="action-bar">
        <button
          type="button"
          className="primary-button"
          data-sound="back"
          onClick={onReturnToTitle}
        >
          ゲームを終了
        </button>
      </footer>
    </main>
  );
};
