import { useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";

import { Modal } from "./Modal";
import { trimText } from "../lib/game";
import { playSound } from "../lib/sound";

type TitleScreenProps = {
  playerName: string;
  roomIdInput: string;
  invitedRoomId: string;
  joinError: string;
  isJoinModalOpen: boolean;
  isBusy: boolean;
  onPlayerNameChange: (value: string) => void;
  onRoomIdInputChange: (value: string) => void;
  onCreateRoom: () => void;
  onOpenJoinModal: () => void;
  onCloseJoinModal: () => void;
  onJoinRoom: (roomId: string) => void;
};

const LOGO_LETTERS = [..."IWILLBINGO"];

export const TitleScreen = ({
  playerName,
  roomIdInput,
  invitedRoomId,
  joinError,
  isJoinModalOpen,
  isBusy,
  onPlayerNameChange,
  onRoomIdInputChange,
  onCreateRoom,
  onOpenJoinModal,
  onCloseJoinModal,
  onJoinRoom,
}: TitleScreenProps) => {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [isNameMissing, setIsNameMissing] = useState(false);

  const withPlayerName = (action: () => void) => () => {
    if (trimText(playerName) === "") {
      setIsNameMissing(true);
      playSound("error");
      nameInputRef.current?.focus();
      return;
    }

    action();
  };

  const isInvited = invitedRoomId !== "";
  const handlePrimary = withPlayerName(
    isInvited ? () => onJoinRoom(invitedRoomId) : onOpenJoinModal,
  );

  return (
    <main className="screen title-screen">
      <div className="title-hero">
        <h1>
          <span className="sr-only">I Will BINGO</span>
          <span className="logo-card" aria-hidden="true">
            {LOGO_LETTERS.map((letter, index) => (
              <span
                key={index}
                className={`logo-cell ${index >= 5 ? "is-bingo" : ""} ${
                  index === 0 ? "is-subject" : ""
                }`}
                style={{ "--index": index } as CSSProperties}
              >
                {letter}
              </span>
            ))}
          </span>
        </h1>
        <p className="title-tagline">Change Your Destiny</p>
      </div>

      <form
        className="title-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          handlePrimary();
        }}
      >
        {isInvited ? (
          <p className="invite-note">
            ルーム <strong>{invitedRoomId}</strong> に招待されています
          </p>
        ) : null}

        <label className="field">
          <span>プレイヤー名</span>
          <input
            ref={nameInputRef}
            value={playerName}
            onChange={(event) => {
              setIsNameMissing(false);
              onPlayerNameChange(event.target.value);
            }}
            placeholder="みんなに表示される名前"
            maxLength={24}
            autoComplete="nickname"
            enterKeyHint="go"
            aria-invalid={isNameMissing}
            aria-describedby={isNameMissing ? "name-error" : undefined}
          />
          {isNameMissing ? (
            <em id="name-error" className="field-error" role="alert">
              プレイヤー名を入力してください
            </em>
          ) : null}
        </label>

        <button
          type="submit"
          className="primary-button"
          data-sound="confirm"
          disabled={isBusy}
        >
          {isInvited ? "このルームに参加" : "ルームに参加"}
        </button>
        <button
          type="button"
          className="secondary-button"
          data-sound="confirm"
          onClick={withPlayerName(onCreateRoom)}
          disabled={isBusy}
        >
          ルームを作成
        </button>
        {isInvited ? (
          <button
            type="button"
            className="text-button"
            onClick={withPlayerName(onOpenJoinModal)}
            disabled={isBusy}
          >
            別のルームIDを入力
          </button>
        ) : null}
      </form>

      {isJoinModalOpen ? (
        <Modal labelledBy="join-modal-heading" onClose={onCloseJoinModal}>
          <h2 id="join-modal-heading">ルームに参加</h2>
          <form
            className="modal-stack"
            onSubmit={(event) => {
              event.preventDefault();
              onJoinRoom(roomIdInput);
            }}
          >
            <label className="field">
              <span>ルームID</span>
              <input
                value={roomIdInput}
                onChange={(event) => onRoomIdInputChange(event.target.value)}
                placeholder="room-xxxxxxxx"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                aria-invalid={joinError !== ""}
                aria-describedby={joinError !== "" ? "join-error" : undefined}
              />
              {joinError !== "" ? (
                <em id="join-error" className="field-error" role="alert">
                  {joinError}
                </em>
              ) : null}
            </label>
            <button
              type="submit"
              className="primary-button"
              data-sound="confirm"
              disabled={isBusy}
            >
              参加する
            </button>
            <button
              type="button"
              className="secondary-button"
              data-sound="back"
              onClick={onCloseJoinModal}
              disabled={isBusy}
            >
              戻る
            </button>
          </form>
        </Modal>
      ) : null}
    </main>
  );
};
