import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

import { BingoCardView } from "./BingoCardView";
import { DrawReel } from "./DrawReel";
import { EventChoiceModal } from "./EventChoiceModal";
import { EventReel } from "./EventReel";
import { NumberBoardModal } from "./NumberBoardModal";
import { PlayerStrip } from "./PlayerStrip";
import {
  formatPlayerNames,
  formatStep,
  getHighlightedCellSet,
  getPlayerById,
  getPlayerColor,
  getReachCellSet,
} from "../lib/game";
import type {
  EventChoice,
  EventDirection,
  PlayerSummary,
  ResolvedEventSegment,
  Room,
} from "../types/game";

type GameScreenProps = {
  room: Room;
  currentPlayer: PlayerSummary | null;
  isHost: boolean;
  isBusy: boolean;
  canAct: boolean;
  matchingPositionId: number | null;
  isEventChoicePending: boolean;
  eventChoice: EventChoice | null;
  onAct: () => void;
  onNextRound: () => void;
  onSubmitEventChoice: (direction: EventDirection) => void;
};

const START_OVERLAY_MS = 1400;
const RECENT_COUNT = 3;

const getAnnouncement = (bingoCount: number, reachCount: number) => {
  if (bingoCount > 0) return "ビンゴ!";
  if (reachCount >= 3) return `${reachCount}面リーチ!`;
  if (reachCount === 2) return "ダブルリーチ!";
  if (reachCount === 1) return "リーチ!";
  return "";
};

export const GameScreen = ({
  room,
  currentPlayer,
  isHost,
  isBusy,
  canAct,
  matchingPositionId,
  isEventChoicePending,
  eventChoice,
  onAct,
  onNextRound,
  onSubmitEventChoice,
}: GameScreenProps) => {
  const session = room.currentSession;
  const { currentDrawnNumber, currentEvent, eventGauge, eventGaugeMax } =
    session;

  const [dismissedStartKey, setDismissedStartKey] = useState("");
  const [completedDrawKey, setCompletedDrawKey] = useState("");
  const [completedEventId, setCompletedEventId] = useState("");
  const [activeSegment, setActiveSegment] =
    useState<ResolvedEventSegment | null>(null);
  const [isBoardOpen, setIsBoardOpen] = useState(false);

  // 演出は「開始 → 抽選 → 運命改変」の順に、それぞれの key が完了済みかで判定する。
  const startKey = session.round === 1 ? session.id : "";
  const drawKey = `${session.id}:${session.round}`;
  const resolvedEventId =
    currentEvent && currentEvent.resolvedTimeline.length > 0
      ? (currentEvent.animationId ?? "")
      : "";
  const isStarting = startKey !== "" && dismissedStartKey !== startKey;
  const isDrawing =
    !isStarting && resolvedEventId === "" && completedDrawKey !== drawKey;
  const isShifting =
    resolvedEventId !== "" && completedEventId !== resolvedEventId;
  const isPresenting = isStarting || isDrawing || isShifting;

  const canActNow = canAct && !isPresenting;
  const isHit = canActNow && matchingPositionId !== null;
  const hasSubmittedChoice = currentPlayer?.hasSubmittedEventChoice ?? false;
  const announcement = getAnnouncement(
    currentPlayer?.bingoCount ?? 0,
    currentPlayer?.reachCount ?? 0,
  );

  // 抽選中の番号は、演出が終わるまで履歴にも出さない。
  const pastNumbers = session.drawnNumbers.filter(
    (value) => value !== currentDrawnNumber,
  );
  const recentNumbers = pastNumbers.slice(-RECENT_COUNT).reverse();
  const isGaugeFull = eventGaugeMax > 0 && eventGauge >= eventGaugeMax;
  const gaugePercent =
    eventGaugeMax > 0 ? Math.min(100, (eventGauge / eventGaugeMax) * 100) : 0;

  const isPlayerDone = (player: PlayerSummary) =>
    isEventChoicePending
      ? player.hasSubmittedEventChoice
      : player.hasActedThisRound;
  const waitingFor = formatPlayerNames(
    room.players.filter((player) => !isPlayerDone(player)),
  );

  useEffect(() => {
    if (startKey === "") return;

    const timeoutId = window.setTimeout(
      () => setDismissedStartKey(startKey),
      START_OVERLAY_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [startKey]);

  const renderBallNumber = () => {
    if (isStarting || currentDrawnNumber === null) return null;

    if (currentEvent && resolvedEventId !== "") {
      return (
        <EventReel
          key={resolvedEventId}
          event={currentEvent}
          onSegmentStart={setActiveSegment}
          onComplete={() => {
            setActiveSegment(null);
            setCompletedEventId(resolvedEventId);
          }}
        />
      );
    }

    return (
      <DrawReel
        key={drawKey}
        targetNumber={currentDrawnNumber}
        onSettled={() => setCompletedDrawKey(drawKey)}
      />
    );
  };

  const renderSideInfo = () => {
    if (isShifting && activeSegment) {
      return (
        <div
          key={activeSegment.order}
          className="step-chip"
          style={
            {
              "--player": getPlayerColor(room, activeSegment.playerId),
            } as CSSProperties
          }
        >
          <span>{getPlayerById(room, activeSegment.playerId)?.name}</span>
          <strong>{formatStep(activeSegment.selectedStep)}</strong>
        </div>
      );
    }

    return (
      <p className="gauge-label">
        <span>運命ゲージ</span>
        {isGaugeFull ? (
          <strong>満タン!</strong>
        ) : (
          <strong>
            {eventGauge}
            <small> / {eventGaugeMax}</small>
          </strong>
        )}
      </p>
    );
  };

  const renderAction = () => {
    if (canActNow && matchingPositionId === null) {
      return (
        <button
          type="button"
          className="primary-button"
          onClick={onAct}
          disabled={isBusy}
        >
          {currentDrawnNumber} はなし。スキップする
        </button>
      );
    }

    if (session.phase === "waiting_for_host_next_round" && isHost) {
      return (
        <button
          type="button"
          className="primary-button"
          onClick={onNextRound}
          disabled={isBusy}
        >
          {isGaugeFull ? "運命の番号を引く" : "次の番号を引く"}
        </button>
      );
    }

    const getStatus = () => {
      if (isStarting) return "まもなく始まります";
      if (isDrawing) return "抽選中…";
      if (isShifting) return "運命が動いています…";
      if (isEventChoicePending) return "運命のカードを選んでいます";
      if (isHit) return `${currentDrawnNumber} があります! 光るマスをタップ`;
      if (session.phase === "waiting_for_host_next_round") {
        return "ホストが次の番号を引きます";
      }
      return `${waitingFor}を待っています`;
    };

    return (
      <p className={`status-pill ${isHit ? "is-hit" : ""}`} role="status">
        {getStatus()}
      </p>
    );
  };

  return (
    <main className="screen game-screen">
      <header className="screen-header">
        <h1>ラウンド {session.round}</h1>
      </header>

      <section className="draw-row" aria-label="抽選">
        <button
          type="button"
          className="recent-numbers"
          onClick={() => setIsBoardOpen(true)}
          aria-label="出た番号の一覧を開く"
        >
          <span className="recent-label">出た番号</span>
          <span className="recent-balls">
            {recentNumbers.length > 0
              ? recentNumbers.map((value) => <i key={value}>{value}</i>)
              : "まだなし"}
          </span>
        </button>

        <div
          className={[
            "draw-ball",
            isGaugeFull && "is-full",
            isHit && "is-hit",
            !isPresenting && "is-settled",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ "--gauge-progress": `${gaugePercent}%` } as CSSProperties}
        >
          <div className="draw-ball-face">{renderBallNumber()}</div>
          <span className="sr-only" aria-live="assertive">
            {isPresenting ? "" : `抽選番号は ${currentDrawnNumber} です`}
          </span>
        </div>

        {renderSideInfo()}
      </section>

      <PlayerStrip
        room={room}
        currentPlayerId={currentPlayer?.id ?? null}
        isDone={isPlayerDone}
      />

      <section className="board-area" aria-label="あなたのカード">
        <BingoCardView
          player={currentPlayer}
          color={getPlayerColor(room, currentPlayer?.id ?? "")}
          targetPositionId={canActNow ? matchingPositionId : null}
          reachPositions={getReachCellSet(currentPlayer?.card ?? null)}
          winningPositions={getHighlightedCellSet(currentPlayer?.card ?? null)}
          isBusy={isBusy}
          onAct={onAct}
        />
        {announcement !== "" ? (
          <p key={announcement} className="announcement" role="status">
            {announcement}
          </p>
        ) : null}
      </section>

      <footer className="action-bar">{renderAction()}</footer>

      {isStarting ? (
        <div className="start-overlay" role="status">
          <strong>ビンゴスタート!</strong>
        </div>
      ) : null}

      {isEventChoicePending && !isPresenting ? (
        <EventChoiceModal
          eventChoice={eventChoice}
          drawnNumber={currentDrawnNumber}
          hasSubmitted={hasSubmittedChoice}
          waitingFor={waitingFor}
          isBusy={isBusy}
          onSubmit={onSubmitEventChoice}
        />
      ) : null}

      {isBoardOpen ? (
        <NumberBoardModal
          drawnNumbers={isPresenting ? pastNumbers : session.drawnNumbers}
          onClose={() => setIsBoardOpen(false)}
        />
      ) : null}
    </main>
  );
};
