import type { CSSProperties } from "react";

import { getPlayerColor } from "../lib/game";
import type { PlayerSummary, Room } from "../types/game";

type PlayerStripProps = {
  room: Room;
  currentPlayerId: string | null;
  isDone: (player: PlayerSummary) => boolean;
};

export const PlayerStrip = ({
  room,
  currentPlayerId,
  isDone,
}: PlayerStripProps) => (
  <ul className="player-strip" aria-label="プレイヤーの状況">
    {room.players.map((player) => {
      const done = isDone(player);
      const hasBingo = (player.bingoCount ?? 0) > 0;
      const hasReach = (player.reachCount ?? 0) > 0;

      return (
        <li
          key={player.id}
          className={[
            done && "is-done",
            player.id === currentPlayerId && "is-self",
          ]
            .filter(Boolean)
            .join(" ")}
          style={
            { "--player": getPlayerColor(room, player.id) } as CSSProperties
          }
        >
          <span className="player-ball" aria-hidden="true">
            {done ? "✓" : [...player.name][0]}
          </span>
          <span className="strip-name">{player.name}</span>
          {hasBingo || hasReach ? (
            <b className="strip-badge">{hasBingo ? "ビンゴ" : "リーチ"}</b>
          ) : null}
          <span className="sr-only">{done ? "操作済み" : "操作待ち"}</span>
        </li>
      );
    })}
  </ul>
);
