import type { CSSProperties } from "react";

import { Modal } from "./Modal";
import { getPlayerColor } from "../lib/game";
import type { PlayerSummary, Room } from "../types/game";

type RoomScreenProps = {
  room: Room;
  currentPlayer: PlayerSummary | null;
  isHost: boolean;
  canStart: boolean;
  isBusy: boolean;
  isLeaveModalOpen: boolean;
  onShareInvite: () => void;
  onCopyRoomId: () => void;
  onPrepare: () => void;
  onStartSession: () => void;
  onOpenLeaveModal: () => void;
  onCloseLeaveModal: () => void;
  onConfirmLeave: () => void;
};

export const RoomScreen = ({
  room,
  currentPlayer,
  isHost,
  canStart,
  isBusy,
  isLeaveModalOpen,
  onShareInvite,
  onCopyRoomId,
  onPrepare,
  onStartSession,
  onOpenLeaveModal,
  onCloseLeaveModal,
  onConfirmLeave,
}: RoomScreenProps) => {
  const waitingCount = room.players.filter(
    (player) => !player.isReadyForStart,
  ).length;
  const isReady = currentPlayer?.isReadyForStart ?? false;
  const isAlone = room.players.length === 1;
  // 最後の 1 人が準備 OK にした時点で、backend は新規参加を締め切る。
  const willCloseEntry = !isReady && waitingCount === 1;

  const getHint = () => {
    if (isAlone && !isReady) {
      return "まだあなただけです。締め切ると、あとから誰も参加できません。";
    }
    if (canStart || waitingCount === 0) return "参加受付を締め切りました。";
    if (isHost && willCloseEntry) {
      return "ほかの全員が準備OKです。締め切ると開始できます。";
    }
    return "全員が準備OKになると、参加受付を締め切ります。";
  };

  const renderAction = () => {
    if (!isReady) {
      return (
        <button
          type="button"
          className="primary-button"
          data-sound="confirm"
          onClick={onPrepare}
          disabled={isBusy}
        >
          {isHost && willCloseEntry ? "参加を締め切る" : "準備OK"}
        </button>
      );
    }

    if (canStart) {
      return (
        <button
          type="button"
          className="primary-button"
          data-sound="confirm"
          onClick={onStartSession}
          disabled={isBusy}
        >
          ゲームを始める
        </button>
      );
    }

    return (
      <p className="status-pill" role="status">
        {waitingCount > 0
          ? `あと${waitingCount}人の準備を待っています`
          : "ホストの開始を待っています"}
      </p>
    );
  };

  return (
    <main className="screen room-screen">
      <header className="screen-header">
        <h1>待機ルーム</h1>
        <button
          type="button"
          className="text-button"
          onClick={onOpenLeaveModal}
          disabled={isBusy}
        >
          退室する
        </button>
      </header>

      <section className="paper invite-panel">
        <h2>友だちを呼ぶ</h2>
        <p className="invite-id">
          <span>ルームID</span>
          <strong>{room.id}</strong>
        </p>
        <div className="button-row">
          <button type="button" className="ink-button" onClick={onShareInvite}>
            招待リンクを送る
          </button>
          <button type="button" className="outline-button" onClick={onCopyRoomId}>
            IDをコピー
          </button>
        </div>
      </section>

      <section className="paper roster-panel">
        <div className="roster-heading">
          <h2>参加者</h2>
          <span>
            {room.players.length - waitingCount} / {room.players.length}{" "}
            人が準備OK
          </span>
        </div>
        <ul className="roster">
          {room.players.map((player) => (
            <li
              key={player.id}
              style={
                { "--player": getPlayerColor(room, player.id) } as CSSProperties
              }
            >
              <span className="player-ball" aria-hidden="true">
                {[...player.name][0]}
              </span>
              <span className="roster-name">
                <strong>{player.name}</strong>
                {player.id === room.hostPlayerId ? <i>ホスト</i> : null}
                {player.id === currentPlayer?.id ? <i>あなた</i> : null}
              </span>
              <span
                className={`ready-mark ${player.isReadyForStart ? "is-ready" : ""}`}
              >
                {player.isReadyForStart ? "準備OK" : "準備中"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="action-bar">
        <p className="action-hint">{getHint()}</p>
        {renderAction()}
      </footer>

      {isLeaveModalOpen ? (
        <Modal labelledBy="leave-modal-heading" onClose={onCloseLeaveModal}>
          <h2 id="leave-modal-heading">退室しますか？</h2>
          <p className="modal-copy">
            {isHost
              ? "あなたはホストです。退室するとルームが閉じ、ほかの参加者も全員退室になります。"
              : "参加受付が締め切られたあとは、このルームに戻れません。"}
          </p>
          <div className="modal-stack">
            <button
              type="button"
              className="primary-button is-danger"
              data-sound="back"
              onClick={onConfirmLeave}
              disabled={isBusy}
            >
              退室する
            </button>
            <button
              type="button"
              className="secondary-button"
              data-sound="back"
              onClick={onCloseLeaveModal}
              disabled={isBusy}
            >
              ルームに残る
            </button>
          </div>
        </Modal>
      ) : null}
    </main>
  );
};
