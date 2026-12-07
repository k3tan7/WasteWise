"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { X } from "lucide-react";
import { buttonClass } from "@/components/ui";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Modal                                                                       */
/* -------------------------------------------------------------------------- */
export function Modal({
  trigger,
  title,
  description,
  children,
  wide = false,
  variant = "primary",
  size = "md",
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
  variant?: string;
  size?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open && !dialogRef.current?.open) dialogRef.current?.showModal(); }, [open]);
  return (
    <>
      <button type="button" className={buttonClass(variant, size)} onClick={() => setOpen(true)}>
        {trigger}
      </button>
      <dialog
        ref={dialogRef}
        onClose={() => setOpen(false)}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-ink-200 bg-white p-0 text-left shadow-xl backdrop:bg-ink-900/50",
          wide ? "max-w-3xl" : "max-w-lg"
        )}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-ink-100 bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 id={titleId} className="text-base font-semibold text-ink-900">{title}</h3>
            {description && <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-ink-500">{description}</p>}
          </div>
          <button type="button" aria-label="Close dialog" onClick={() => dialogRef.current?.close()}
            className="rounded-md p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700 focus-visible:outline-2 focus-visible:outline-brand-500">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-5 sm:px-6" onSubmitCapture={() => dialogRef.current?.close()}>{open ? children : null}</div>
      </dialog>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Submit button (shows pending state from the surrounding form)               */
/* -------------------------------------------------------------------------- */
export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  pendingLabel,
}: {
  children: ReactNode;
  variant?: string;
  size?: string;
  className?: string;
  pendingLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, size, className)}>
      {pending ? pendingLabel ?? "Saving…" : children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Confirm-on-submit button for destructive actions                            */
/* -------------------------------------------------------------------------- */
export function ConfirmButton({
  children,
  message,
  variant = "danger",
  size = "sm",
  className,
}: {
  children: ReactNode;
  message: string;
  variant?: string;
  size?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      className={buttonClass(variant, size, className)}
    >
      {pending ? "…" : children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Flash message (reads ?error= / ?ok= style props passed from the page)      */
/* -------------------------------------------------------------------------- */
export function Flash({ error, ok }: { error?: string; ok?: string }) {
  if (!error && !ok) return null;
  return (
    <div
      role={error ? "alert" : "status"}
      className={cn(
        "mb-5 rounded-xl border px-4 py-3 text-sm",
        error ? "border-red-200 bg-red-50 text-red-700" : "border-brand-200 bg-brand-50 text-brand-800"
      )}
    >
      {error ?? ok}
    </div>
  );
}
