import { useEffect, useRef, type ReactNode } from "react";
import { statusLabels } from "../lib/format";
import type { SubmissionStatus } from "../lib/types";

const statusStyles: Record<SubmissionStatus, string> = {
  PENDING: "bg-brand-soft text-brand-dark",
  OVERDUE: "bg-over-soft text-over",
  SUBMITTED: "bg-done-soft text-done",
  SUBMITTED_LATE: "bg-late-soft text-late",
};

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  const done = status === "SUBMITTED" || status === "SUBMITTED_LATE";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm font-semibold ${statusStyles[status]}`}
    >
      {done && <span aria-hidden="true">✓</span>}
      {statusLabels[status]}
    </span>
  );
}

export function TypeTag({ type }: { type: "INDIVIDUAL" | "GROUP" }) {
  return (
    <span className="rounded border border-line px-2 py-0.5 text-sm text-muted">
      {type === "GROUP" ? "Group" : "Individual"}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-line"
    >
      <div
        className="h-full rounded-full bg-done transition-[width] duration-700"
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

export function Panel({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <section className={`rounded-lg border border-line bg-white p-5 ${className}`}>
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-serif text-3xl font-bold break-words">{title}</h1>
        {detail && <div className="mt-1 text-muted">{detail}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Alert({
  tone = "error",
  children,
}: {
  tone?: "error" | "success" | "info";
  children: ReactNode;
}) {
  const styles = {
    error: "bg-over-soft text-over",
    success: "bg-done-soft text-done",
    info: "bg-late-soft text-late",
  };
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`animate-rise rounded-md px-4 py-3 ${styles[tone]}`}
    >
      {children}
    </p>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-white px-6 py-10 text-center">
      <h2 className="font-serif text-xl font-semibold">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">{label}</span>
      {[40, 100, 100].map((width, index) => (
        <div
          key={index}
          className="h-16 animate-pulse rounded-lg bg-line/70"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}

/** A native modal dialog: focus trapping and Escape come from the browser. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] animate-rise rounded-lg border border-line bg-white p-6 text-ink backdrop:bg-ink/50"
    >
      <h2 className="font-serif text-xl font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
    </dialog>
  );
}
