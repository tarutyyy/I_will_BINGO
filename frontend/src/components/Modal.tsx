import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

type ModalProps = {
  labelledBy: string;
  className?: string;
  /** 省略すると、Esc や背景タップでは閉じられないモーダルになる。 */
  onClose?: () => void;
  children: ReactNode;
};

export const Modal = ({
  labelledBy,
  className = "",
  onClose,
  children,
}: ModalProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // 先頭のボタンにフォーカス枠が付くと選択済みに見えるため、入力欄がなければ本体に当てる。
    if (!dialog?.querySelector("input")) dialog?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      className={`modal ${className}`}
      aria-labelledby={labelledBy}
      {...(onClose ? {} : { closedby: "none" })}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClose={() => {
        // closedby 未対応のブラウザは Esc の連打で強制的に閉じるため、状態と揃え直す。
        const dialog = dialogRef.current;
        if (!dialog || dialog.open) return;
        if (onClose) onClose();
        else dialog.showModal();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div className="modal-body">{children}</div>
    </dialog>
  );
};
