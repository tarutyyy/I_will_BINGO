import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

import { GameScreen } from "./components/GameScreen";
import { ResultScreen } from "./components/ResultScreen";
import { RoomScreen } from "./components/RoomScreen";
import { SoundToggle } from "./components/SoundToggle";
import { StartupModal } from "./components/StartupModal";
import { TitleScreen } from "./components/TitleScreen";
import { useRoomSounds } from "./hooks/useRoomSounds";
import {
  BRAND_COLOR,
  buildInviteUrl,
  getApiMessage,
  getEndReasonLabel,
  getPlayerById,
  getPlayerColor,
  getScreenFromRoom,
  readInvitedRoomId,
  trimText,
} from "./lib/game";
import { attachUiSounds, playSound } from "./lib/sound";
import type {
  ApiResponse,
  EventChoice,
  EventDirection,
  Notice,
  NoticeTone,
  Room,
  StartupRequestType,
} from "./types/game";
import "./App.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.trim() || "http://localhost:3000";

const STORAGE_KEYS = {
  playerName: "iwillbingo:playerName",
  roomId: "iwillbingo:roomId",
  playerId: "iwillbingo:playerId",
} as const;

const STARTUP_MODAL_DELAY_MS = 400;
const NOTICE_DURATION_MS = 3500;
const RECONNECT_DELAY_MS = 3000;

const readStoredValue = (key: string) => {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(key) ?? "";
};

const writeStoredValue = (key: string, value: string) => {
  if (typeof window === "undefined") return;

  if (value === "") {
    window.sessionStorage.removeItem(key);
    return;
  }

  window.sessionStorage.setItem(key, value);
};

const hasStoredRoom = () =>
  readStoredValue(STORAGE_KEYS.roomId) !== "" &&
  readStoredValue(STORAGE_KEYS.playerId) !== "";

const requestApi = async (
  path: string,
  options?: RequestInit,
): Promise<ApiResponse> => {
  let response: Response;
  let payload: ApiResponse;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    payload = (await response.json()) as ApiResponse;
  } catch {
    throw new Error(
      "サーバーに接続できませんでした。通信環境を確認して、もう一度お試しください。",
    );
  }

  if (!response.ok) {
    throw new Error(getApiMessage(payload, "リクエストに失敗しました。"));
  }

  return payload;
};

const requestRoom = async (path: string, options?: RequestInit) => {
  const payload = await requestApi(path, options);

  if (!payload.room) {
    throw new Error("サーバーの応答が正しくありません。");
  }

  return { ...payload, room: payload.room };
};

const postJson = (body: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(body),
});

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "処理に失敗しました。";

const App = () => {
  const noticeIdRef = useRef(0);

  const [playerName, setPlayerName] = useState(() =>
    readStoredValue(STORAGE_KEYS.playerName),
  );
  const [roomIdInput, setRoomIdInput] = useState(() =>
    readStoredValue(STORAGE_KEYS.roomId),
  );
  const [playerId, setPlayerId] = useState(() =>
    readStoredValue(STORAGE_KEYS.playerId),
  );
  const [invitedRoomId, setInvitedRoomId] = useState(readInvitedRoomId);
  const [room, setRoom] = useState<Room | null>(null);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(hasStoredRoom);
  const [startupRequestType, setStartupRequestType] =
    useState<StartupRequestType | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [connectionAttempt, setConnectionAttempt] = useState(0);
  const [loadedEventChoice, setLoadedEventChoice] = useState<{
    round: number;
    choice: EventChoice;
  } | null>(null);

  const roomId = room?.id ?? null;
  const screen = getScreenFromRoom(room);
  const session = room?.currentSession ?? null;
  const round = session?.round ?? 0;
  const currentPlayer = getPlayerById(room, playerId);
  const isHost = room !== null && playerId === room.hostPlayerId;
  const canStart = isHost && session?.phase === "waiting_for_host_start";
  const matchingCell =
    currentPlayer?.card?.cells.find(
      (cell) =>
        !cell.isFree &&
        !cell.isOpened &&
        cell.value === session?.currentDrawnNumber,
    ) ?? null;
  const canAct =
    session?.phase === "waiting_for_player_actions" &&
    currentPlayer !== null &&
    !currentPlayer.hasActedThisRound;
  const isEventChoicePending = session?.phase === "waiting_for_event_choices";
  const eventChoice =
    isEventChoicePending && loadedEventChoice?.round === round
      ? loadedEventChoice.choice
      : null;
  const winners =
    room?.players.filter((player) =>
      room.currentSession.winners.includes(player.id),
    ) ?? [];
  const resultHeadline =
    winners.length > 0
      ? `${winners.map((winner) => winner.name).join(" / ")}の優勝!`
      : getEndReasonLabel(session?.endReason ?? null);
  const stageColor =
    screen === "title"
      ? BRAND_COLOR
      : getPlayerColor(
          room,
          screen === "result" && winners.length > 0 ? winners[0].id : playerId,
        );
  const shouldWarnOnPageExit = room !== null || isBootstrapping;

  const notify = useCallback((text: string, tone: NoticeTone) => {
    noticeIdRef.current += 1;
    setNotice({ id: noticeIdRef.current, text, tone });
    if (tone !== "neutral") playSound(tone);
  }, []);

  const resetToTitle = useCallback(() => {
    setRoom(null);
    setPlayerId("");
    setRoomIdInput("");
    setIsJoinModalOpen(false);
    setIsLeaveModalOpen(false);
    setIsReconnecting(false);
    setLoadedEventChoice(null);
  }, []);

  useRoomSounds(room, playerId);
  useEffect(() => attachUiSounds(), []);

  useEffect(() => {
    writeStoredValue(STORAGE_KEYS.playerName, playerName);
  }, [playerName]);

  useEffect(() => {
    writeStoredValue(STORAGE_KEYS.roomId, roomIdInput);
  }, [roomIdInput]);

  useEffect(() => {
    writeStoredValue(STORAGE_KEYS.playerId, playerId);
  }, [playerId]);

  useEffect(() => {
    if (!notice) return;

    const timeoutId = window.setTimeout(
      () => setNotice(null),
      NOTICE_DURATION_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  useEffect(() => {
    if (!shouldWarnOnPageExit) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [shouldWarnOnPageExit]);

  useEffect(() => {
    if (!shouldWarnOnPageExit) return;

    const historyState = window.history.state as
      | { iwillbingoGuard?: boolean }
      | null;

    if (!historyState?.iwillbingoGuard) {
      window.history.pushState(
        { iwillbingoGuard: true },
        "",
        window.location.href,
      );
    }

    const handlePopState = () => {
      window.alert(
        "この画面ではブラウザバックに対応していません。画面内の操作で戻ってください。",
      );
      window.history.pushState(
        { iwillbingoGuard: true },
        "",
        window.location.href,
      );
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [shouldWarnOnPageExit]);

  useEffect(() => {
    if (!hasStoredRoom()) return;

    void (async () => {
      try {
        const payload = await requestRoom(
          `/rooms/${readStoredValue(STORAGE_KEYS.roomId)}`,
        );
        setRoom(payload.room);
        notify("前回のルームに戻りました。", "neutral");
      } catch (error) {
        resetToTitle();
        notify(getErrorMessage(error), "error");
      } finally {
        setIsBootstrapping(false);
      }
    })();
  }, [notify, resetToTitle]);

  useEffect(() => {
    if (!roomId) return;

    const source = new EventSource(`${API_BASE}/rooms/${roomId}/events`);
    let isDisposed = false;
    let retryTimeoutId = 0;

    const recoverConnection = async () => {
      const response = await fetch(`${API_BASE}/rooms/${roomId}`).catch(
        () => null,
      );

      if (isDisposed) return;

      if (response?.status === 404) {
        resetToTitle();
        notify("ルームがなくなったため、タイトルに戻りました。", "error");
        return;
      }

      setConnectionAttempt((attempt) => attempt + 1);
    };

    source.addEventListener("room_updated", (event) => {
      const payload = JSON.parse(
        (event as MessageEvent<string>).data,
      ) as ApiResponse;

      if (!payload.room) return;

      setRoom(payload.room);
      setIsReconnecting(false);
    });

    source.addEventListener("room_closed", (event) => {
      const payload = JSON.parse(
        (event as MessageEvent<string>).data,
      ) as ApiResponse;

      resetToTitle();
      notify(payload.message ?? "ルームが閉じられました。", "neutral");
    });

    source.onopen = () => setIsReconnecting(false);
    source.onerror = () => {
      setIsReconnecting(true);

      // 通信断なら EventSource が自動で繋ぎ直す。
      // CLOSED は HTTP エラーで諦めた状態なので、ルームの有無を確かめて繋ぎ直す。
      if (source.readyState !== EventSource.CLOSED) return;
      retryTimeoutId = window.setTimeout(
        () => void recoverConnection(),
        RECONNECT_DELAY_MS,
      );
    };

    return () => {
      isDisposed = true;
      window.clearTimeout(retryTimeoutId);
      source.close();
    };
  }, [connectionAttempt, notify, resetToTitle, roomId]);

  useEffect(() => {
    if (!roomId || !playerId || !isEventChoicePending) return;

    let isCancelled = false;

    void (async () => {
      try {
        const payload = await requestApi(
          `/rooms/${roomId}/session/event-choice?playerId=${encodeURIComponent(playerId)}`,
        );

        if (!payload.eventChoice || isCancelled) return;

        setLoadedEventChoice({ round, choice: payload.eventChoice });
      } catch (error) {
        if (!isCancelled) notify(getErrorMessage(error), "error");
      }
    })();

    return () => {
      isCancelled = true;
    };
  }, [isEventChoicePending, notify, playerId, roomId, round]);

  const runAction = async (
    action: () => Promise<void>,
    onError: (message: string) => void = (message) => notify(message, "error"),
  ) => {
    setIsBusy(true);
    setNotice(null);

    try {
      await action();
    } catch (error) {
      onError(getErrorMessage(error));
    } finally {
      setIsBusy(false);
    }
  };

  const enterRoom = async (type: StartupRequestType, path: string) => {
    const modalDelayId = window.setTimeout(
      () => setStartupRequestType(type),
      STARTUP_MODAL_DELAY_MS,
    );

    try {
      const payload = await requestRoom(
        path,
        postJson({ name: trimText(playerName) }),
      );

      if (!payload.playerId) {
        throw new Error("サーバーの応答が正しくありません。");
      }

      setRoom(payload.room);
      setPlayerId(payload.playerId);
      setRoomIdInput(payload.room.id);
      setIsJoinModalOpen(false);
      setInvitedRoomId("");
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
    } finally {
      window.clearTimeout(modalDelayId);
      setStartupRequestType(null);
    }
  };

  const handleCreateRoom = () =>
    runAction(() => enterRoom("create", "/rooms"));

  const handleJoinRoom = (targetRoomId: string) => {
    const trimmedRoomId = trimText(targetRoomId);

    const showJoinError = (message: string) => {
      setJoinError(message);
      playSound("error");
    };

    if (trimmedRoomId === "") {
      showJoinError("ルームIDを入力してください");
      return;
    }

    setJoinError("");
    void runAction(
      () =>
        enterRoom("join", `/rooms/${encodeURIComponent(trimmedRoomId)}/join`),
      isJoinModalOpen ? showJoinError : undefined,
    );
  };

  const handlePrepare = () =>
    runAction(async () => {
      if (!room || !currentPlayer) return;

      if (!currentPlayer.card) {
        const setupPayload = await requestRoom(
          `/rooms/${room.id}/session/setup`,
          postJson({ playerId }),
        );
        setRoom(setupPayload.room);
      }

      const readyPayload = await requestRoom(
        `/rooms/${room.id}/session/ready`,
        postJson({ playerId }),
      );
      setRoom(readyPayload.room);
    });

  const handleSessionPost = (action: "start" | "act" | "next-round") =>
    runAction(async () => {
      if (!room) return;

      const payload = await requestRoom(
        `/rooms/${room.id}/session/${action}`,
        postJson({ playerId }),
      );
      setRoom(payload.room);
    });

  const handleSubmitEventChoice = (direction: EventDirection) =>
    runAction(async () => {
      if (!room) return;

      // 提出後の room は、全員同時に演出へ入れるよう SSE 側の更新だけで反映する。
      await requestRoom(
        `/rooms/${room.id}/session/event-choice`,
        postJson({ playerId, direction }),
      );
    });

  const handleLeaveRoom = () =>
    runAction(async () => {
      if (!room) return;

      if (isHost) {
        await requestApi(`/rooms/${room.id}`, {
          ...postJson({ playerId }),
          method: "DELETE",
        });
      } else {
        await requestApi(`/rooms/${room.id}/leave`, postJson({ playerId }));
      }

      resetToTitle();
      // ホスト自身にも room_closed が届くため、その通知は出さない。
      setNotice(null);
    });

  const copyText = async (value: string, label: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = value;
        textarea.setAttribute("readonly", "true");
        textarea.style.position = "absolute";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.select();
        const didCopy = document.execCommand("copy");
        document.body.removeChild(textarea);

        if (!didCopy) throw new Error("copy failed");
      }

      notify(`${label}をコピーしました。`, "success");
    } catch {
      notify(`${label}をコピーできませんでした。`, "error");
    }
  };

  const handleShareInvite = async () => {
    if (!room) return;

    const url = buildInviteUrl(room.id);
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;

    if (isTouchDevice && navigator.share) {
      try {
        await navigator.share({
          title: "I Will BINGO",
          text: "ビンゴのルームに招待します",
          url,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }

    await copyText(url, "招待リンク");
  };

  const renderScreen = () => {
    if (isBootstrapping) {
      return (
        <main className="screen boot-screen" role="status">
          前回のルームを確認しています…
        </main>
      );
    }

    if (!room) {
      return (
        <TitleScreen
          playerName={playerName}
          roomIdInput={roomIdInput}
          invitedRoomId={invitedRoomId}
          joinError={joinError}
          isJoinModalOpen={isJoinModalOpen}
          isBusy={isBusy}
          onPlayerNameChange={setPlayerName}
          onRoomIdInputChange={(value) => {
            setJoinError("");
            setRoomIdInput(value);
          }}
          onCreateRoom={() => void handleCreateRoom()}
          onOpenJoinModal={() => {
            setJoinError("");
            setIsJoinModalOpen(true);
          }}
          onCloseJoinModal={() => setIsJoinModalOpen(false)}
          onJoinRoom={handleJoinRoom}
        />
      );
    }

    if (screen === "room") {
      return (
        <RoomScreen
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          canStart={canStart}
          isBusy={isBusy}
          isLeaveModalOpen={isLeaveModalOpen}
          onShareInvite={() => void handleShareInvite()}
          onCopyRoomId={() => void copyText(room.id, "ルームID")}
          onPrepare={() => void handlePrepare()}
          onStartSession={() => void handleSessionPost("start")}
          onOpenLeaveModal={() => setIsLeaveModalOpen(true)}
          onCloseLeaveModal={() => setIsLeaveModalOpen(false)}
          onConfirmLeave={() => void handleLeaveRoom()}
        />
      );
    }

    if (screen === "game") {
      return (
        <GameScreen
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          isBusy={isBusy}
          canAct={canAct}
          matchingPositionId={matchingCell?.positionId ?? null}
          isEventChoicePending={isEventChoicePending}
          eventChoice={eventChoice}
          onAct={() => void handleSessionPost("act")}
          onNextRound={() => void handleSessionPost("next-round")}
          onSubmitEventChoice={(direction) =>
            void handleSubmitEventChoice(direction)
          }
        />
      );
    }

    return (
      <ResultScreen
        room={room}
        currentPlayer={currentPlayer}
        resultHeadline={resultHeadline}
        winners={winners}
        onReturnToTitle={() => {
          resetToTitle();
          setNotice(null);
        }}
      />
    );
  };

  return (
    <div
      className="app-shell"
      style={{ "--stage": stageColor } as CSSProperties}
    >
      <div className="app-frame">
        {renderScreen()}
        <SoundToggle />
        {room && isReconnecting ? (
          <p className="reconnecting" role="status">
            再接続しています…
          </p>
        ) : null}
      </div>

      {startupRequestType ? (
        <StartupModal requestType={startupRequestType} />
      ) : null}

      {notice ? (
        <div
          key={notice.id}
          // モーダルより手前に出すため、popover で top layer に載せる。
          ref={(element) => element?.showPopover?.()}
          popover="manual"
          className={`notice-banner ${notice.tone}`}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          {notice.text}
        </div>
      ) : null}
    </div>
  );
};

export default App;
