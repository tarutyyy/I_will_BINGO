import { useSyncExternalStore } from "react";

import {
  getSoundEnabled,
  setSoundEnabled,
  subscribeSoundEnabled,
} from "../lib/sound";

export const SoundToggle = () => {
  const isEnabled = useSyncExternalStore(
    subscribeSoundEnabled,
    getSoundEnabled,
  );

  return (
    <button
      type="button"
      className="sound-toggle"
      data-sound="none"
      onClick={() => setSoundEnabled(!isEnabled)}
      aria-pressed={isEnabled}
      aria-label="効果音"
      title={isEnabled ? "効果音を消す" : "効果音を鳴らす"}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        {isEnabled ? (
          <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4" />
        ) : (
          <path d="m16 9.5 5 5m0-5-5 5" />
        )}
      </svg>
    </button>
  );
};
