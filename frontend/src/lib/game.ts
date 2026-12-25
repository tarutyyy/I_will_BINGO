import type {
  BingoCard,
  EventDirection,
  PlayerSummary,
  Room,
  Screen,
  SessionEndReason,
} from "../types/game";

export const MAX_BINGO_NUMBER = 75;

const CARD_SIZE = 5;
const INVITE_QUERY_KEY = "room";

// 白文字とのコントラスト比が 4.5:1 以上になる濃さで揃えている。
const PLAYER_COLORS = [
  "#c62f2b",
  "#1f5fbf",
  "#1b7a4b",
  "#b04f00",
  "#7a43b6",
  "#c2307a",
  "#0b7285",
  "#5b5f73",
];

export const BRAND_COLOR = PLAYER_COLORS[0];

const ALL_LINES = (() => {
  const lines: number[][] = [];

  for (let row = 0; row < CARD_SIZE; row += 1) {
    const line: number[] = [];
    for (let col = 0; col < CARD_SIZE; col += 1) {
      line.push(row * CARD_SIZE + col);
    }
    lines.push(line);
  }

  for (let col = 0; col < CARD_SIZE; col += 1) {
    const line: number[] = [];
    for (let row = 0; row < CARD_SIZE; row += 1) {
      line.push(row * CARD_SIZE + col);
    }
    lines.push(line);
  }

  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);

  return lines;
})();

export const trimText = (value: string) => value.trim();

export const getApiMessage = (payload: unknown, fallback: string) => {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return fallback;
};

export const getScreenFromRoom = (room: Room | null): Screen => {
  if (!room) return "title";
  if (room.currentSession.status === "finished") return "result";
  if (room.currentSession.status === "in_progress") return "game";
  return "room";
};

export const getPlayerById = (room: Room | null, playerId: string) => {
  if (!room || playerId === "") return null;
  return room.players.find((player) => player.id === playerId) ?? null;
};

export const getHighlightedLines = (card: BingoCard | null) => {
  if (!card) return [];

  return ALL_LINES.filter((line) =>
    line.every((positionId) => card.cells[positionId]?.isOpened),
  );
};

export const getHighlightedCellSet = (card: BingoCard | null) => {
  const positions = new Set<number>();

  for (const line of getHighlightedLines(card)) {
    for (const positionId of line) {
      positions.add(positionId);
    }
  }

  return positions;
};

/** あと 1 マスで揃うラインの、まだ開いていないマス。 */
export const getReachCellSet = (card: BingoCard | null) => {
  const positions = new Set<number>();
  if (!card) return positions;

  for (const line of ALL_LINES) {
    const closed = line.filter(
      (positionId) => !card.cells[positionId]?.isOpened,
    );
    if (closed.length === 1) positions.add(closed[0]);
  }

  return positions;
};

/** 参加順で色を割り当てる。全員の端末で同じ色になる。 */
export const getPlayerColor = (room: Room | null, playerId: string) => {
  const index =
    room?.players.findIndex((player) => player.id === playerId) ?? -1;
  return index < 0 ? BRAND_COLOR : PLAYER_COLORS[index % PLAYER_COLORS.length];
};

export const formatPlayerNames = (players: PlayerSummary[]) => {
  const names = players.slice(0, 2).map((player) => player.name);
  const restCount = players.length - names.length;
  return `${names.join("、")}${restCount > 0 ? ` ほか${restCount}人` : ""}`;
};

export const formatStep = (step: number) =>
  step > 0 ? `+${step}` : `\u2212${Math.abs(step)}`;

export const getNextNumber = (value: number, direction: EventDirection) => {
  if (direction === "clockwise") {
    return value === MAX_BINGO_NUMBER ? 1 : value + 1;
  }

  return value === 1 ? MAX_BINGO_NUMBER : value - 1;
};

export const readInvitedRoomId = () =>
  new URLSearchParams(window.location.search).get(INVITE_QUERY_KEY)?.trim() ??
  "";

export const buildInviteUrl = (roomId: string) => {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set(INVITE_QUERY_KEY, roomId);
  return url.toString();
};

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const getEndReasonLabel = (reason: SessionEndReason) => {
  if (reason === "bingo") return "誰かがビンゴしました";
  if (reason === "all_numbers_drawn") return "全ての番号が抽選されました";
  return "ゲーム終了";
};
