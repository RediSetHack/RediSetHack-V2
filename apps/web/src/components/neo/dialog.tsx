"use client";
import { Dialog as Base } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { Button } from "./button";

type ModalProps = {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  actions,
}: ModalProps & { children: ReactNode; actions?: ReactNode }) {
  return (
    <Base.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Base.Popup className="neo-card neo-dialog">
          <header>
            <Base.Title>{title}</Base.Title>
            <Base.Close
              className="neo-button neo-ghost neo-press"
              aria-label="Close"
            >
              ×
            </Base.Close>
          </header>
          {children}
          {actions && <footer>{actions}</footer>}
        </Base.Popup>
      </Base.Portal>
    </Base.Root>
  );
}
export function ConfirmDialog({
  message,
  confirmLabel = "confirm",
  cancelLabel = "cancel",
  onConfirm,
  ...props
}: ModalProps & {
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      {...props}
      actions={
        <>
          <Button variant="ghost" onClick={() => props.onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onConfirm();
              props.onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Base.Description render={<div />}>{message}</Base.Description>
    </Dialog>
  );
}
