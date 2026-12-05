import { useId, type ReactNode } from 'react';

interface DialogFrameProps {
  title: string;
  subtitle?: string;
  /** Tailwind width class, such as `w-[44rem]`. */
  width?: string;
  /** Escape calls this, unless it is null (while busy). */
  onEscape: (() => void) | null;
  children: ReactNode;
  footer: ReactNode;
}

export const primaryButton =
  'rounded bg-sky-700 px-3 py-1 text-sm font-medium text-white hover:bg-sky-800 disabled:bg-slate-300';
export const secondaryButton =
  'rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-40';
export const fieldClass = 'rounded border border-slate-300 px-1 py-0.5';

/** The modal shell the app's dialogs share. */
export function DialogFrame({
  title,
  subtitle,
  width = 'w-[32rem]',
  onEscape,
  children,
  footer,
}: DialogFrameProps) {
  const titleId = useId();
  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-slate-900/30">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[90vh] ${width} flex-col rounded-md bg-white p-5 shadow-lg`}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && onEscape) onEscape();
        }}
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        {subtitle !== undefined && (
          <p className="text-sm text-slate-600">{subtitle}</p>
        )}
        {children}
        <div className="mt-4 flex justify-end gap-2">{footer}</div>
      </div>
    </div>
  );
}

/** An error line inside a dialog. */
export function DialogError({ error }: { error: string | null }) {
  if (error === null) return null;
  return (
    <p
      role="alert"
      className="mt-3 rounded bg-red-50 px-2 py-1 text-sm text-red-800"
    >
      {error}
    </p>
  );
}
