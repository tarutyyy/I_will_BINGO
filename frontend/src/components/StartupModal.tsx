import { useEffect, useState } from "react";

import { Modal } from "./Modal";
import type { StartupRequestType } from "../types/game";

const DELAYED_AFTER_SECONDS = 60;

type StartupModalProps = {
  requestType: StartupRequestType;
};

export const StartupModal = ({ requestType }: StartupModalProps) => {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const intervalId = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <Modal labelledBy="startup-modal-heading" className="startup-modal">
      <div className="startup-ball" aria-hidden="true">
        <span>{elapsedSeconds}秒</span>
      </div>
      <h2 id="startup-modal-heading">サーバーを起動しています</h2>
      <p className="modal-copy" role="status">
        {elapsedSeconds >= DELAYED_AFTER_SECONDS
          ? "起動に時間がかかっています。時間をおいて、もう一度お試しください。"
          : requestType === "create"
            ? "起動が終わりしだい、ルームを作成します。"
            : "起動が終わりしだい、ルームに参加します。"}
      </p>
      <p className="modal-note">
        しばらく使われていないと、起動に 30〜60 秒ほどかかります。
      </p>
    </Modal>
  );
};
