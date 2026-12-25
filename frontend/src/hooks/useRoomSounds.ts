import { useEffect, useRef } from "react";

import { playSound } from "../lib/sound";
import type { PlayerSummary, Room } from "../types/game";

const countReady = (room: Room) =>
  room.players.filter((player) => player.isReadyForStart).length;

const playLobbySounds = (previous: Room, room: Room) => {
  const readyCount = countReady(room);

  if (room.players.length > previous.players.length) {
    playSound("join", room.players.length);
  }

  if (readyCount <= countReady(previous)) return;

  if (room.currentSession.phase === "waiting_for_host_start") {
    playSound("allReady");
  } else {
    playSound("ready", readyCount);
  }
};

const playGameSounds = (previous: Room, room: Room, playerId: string) => {
  const before = new Map(previous.players.map((player) => [player.id, player]));
  const hasOther = (
    predicate: (player: PlayerSummary, old: PlayerSummary) => boolean,
  ) =>
    room.players.some((player) => {
      const old = before.get(player.id);
      return player.id !== playerId && old && predicate(player, old);
    });

  if (
    hasOther((player, old) => (player.reachCount ?? 0) > (old.reachCount ?? 0))
  ) {
    playSound("otherReach");
  } else if (
    hasOther(
      (player, old) =>
        (player.hasActedThisRound && !old.hasActedThisRound) ||
        (player.hasSubmittedEventChoice && !old.hasSubmittedEventChoice),
    )
  ) {
    playSound("otherActed");
  }

  const { eventGauge, eventGaugeMax } = room.currentSession;
  const previousGauge = previous.currentSession.eventGauge;
  if (eventGauge <= previousGauge) return;

  if (previousGauge < eventGaugeMax && eventGauge >= eventGaugeMax) {
    playSound("gaugeFull");
  } else if (eventGauge < eventGaugeMax) {
    playSound("gauge", eventGauge / eventGaugeMax);
  }
};

/** 自分以外の動きも含め、サーバーから届いたルームの変化を音にする。 */
export const useRoomSounds = (room: Room | null, playerId: string) => {
  const previousRoomRef = useRef<Room | null>(null);

  useEffect(() => {
    const previous = previousRoomRef.current;
    previousRoomRef.current = room;

    if (!room || previous === room) return;

    if (previous?.id !== room.id) {
      if (room.currentSession.status === "waiting") {
        playSound("join", room.players.length);
      }
      return;
    }

    if (room.currentSession.status === "waiting") {
      playLobbySounds(previous, room);
    } else if (
      room.currentSession.status === "in_progress" &&
      previous.currentSession.status === "in_progress"
    ) {
      playGameSounds(previous, room, playerId);
    }
  }, [playerId, room]);
};
