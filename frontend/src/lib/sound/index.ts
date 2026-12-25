import { isUiSoundName, recipes } from "./recipes";
import type { UiSoundName } from "./recipes";
import { createSynth } from "./synth";
import type { Synth, Voice } from "./synth";

export type { UiSoundName };

type RecipeArgs = {
  [Name in keyof typeof recipes]: Parameters<
    (typeof recipes)[Name]
  > extends [Voice, ...infer Rest]
    ? Rest
    : never;
};
type SoundName = keyof RecipeArgs;

const players: {
  [Name in SoundName]: (voice: Voice, ...args: RecipeArgs[Name]) => void;
} = recipes;

const STORAGE_KEY = "iwillbingo:sound";
const UNLOCK_EVENTS = ["pointerdown", "touchend", "click", "keydown"] as const;
const RESUME_GRACE_MS = 300;

const listeners = new Set<() => void>();
let isEnabled = window.localStorage.getItem(STORAGE_KEY) !== "off";
let context: AudioContext | null = null;
let synth: Synth | null = null;
let lastResumeAt = Number.NEGATIVE_INFINITY;

/**
 * ブラウザは、ユーザーが画面に触れるまで音を許可しない。
 * 着信などで止められた場合にも戻せるよう、操作のたびに呼ぶ。
 */
const unlock = () => {
  if (!isEnabled) return;

  if (!context) {
    context = new AudioContext({ latencyHint: "interactive" });
    synth = createSynth(context);
  }

  if (context.state === "running") return;

  // タッチの pointerdown では許可されず、touchend や click で初めて通る。
  // 前の resume() が保留中でも、毎回呼び直す。
  lastResumeAt = performance.now();
  void context.resume().catch(() => undefined);
};

const noop = () => undefined;

/** 効果音を鳴らし、途中で止める関数を返す。 */
export const playSound = <Name extends SoundName>(
  name: Name,
  ...args: RecipeArgs[Name]
): (() => void) => {
  // 停止中の AudioContext に積むと、再開した瞬間にまとめて鳴ってしまう。
  if (!isEnabled || !context || !synth) return noop;
  // 許可された直後の操作音だけは、再開を待って鳴らす。
  if (
    context.state !== "running" &&
    performance.now() - lastResumeAt > RESUME_GRACE_MS
  ) {
    return noop;
  }

  const voice = synth.createVoice();
  players[name](voice, ...args);

  return voice.stop;
};

const handleClick = (event: MouseEvent) => {
  const button =
    event.target instanceof Element ? event.target.closest("button") : null;
  if (!button) return;

  const name = button.dataset.sound ?? "tap";
  if (isUiSoundName(name)) playSound(name);
};

/** 全ボタンの操作音を有効にする。音の種類は data-sound で選び、none で消す。 */
export const attachUiSounds = () => {
  for (const type of UNLOCK_EVENTS) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
  document.addEventListener("click", handleClick, { capture: true });

  return () => {
    for (const type of UNLOCK_EVENTS) {
      window.removeEventListener(type, unlock, { capture: true });
    }
    document.removeEventListener("click", handleClick, { capture: true });
  };
};

export const subscribeSoundEnabled = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const getSoundEnabled = () => isEnabled;

export const setSoundEnabled = (nextIsEnabled: boolean) => {
  isEnabled = nextIsEnabled;
  window.localStorage.setItem(STORAGE_KEY, nextIsEnabled ? "on" : "off");
  unlock();
  synth?.setMuted(!nextIsEnabled);
  if (nextIsEnabled) playSound("confirm");
  listeners.forEach((listener) => listener());
};
