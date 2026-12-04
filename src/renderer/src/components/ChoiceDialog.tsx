import { useEffect, useRef } from 'react';

export interface DialogChoice<T extends string> {
  value: T;
  label: string;
  primary?: boolean;
}

export interface DialogRequest<T extends string> {
  title: string;
  message: string;
  choices: Array<DialogChoice<T>>;
  /** The choice for Escape. */
  cancelValue: T;
}

interface ChoiceDialogProps<T extends string> {
  request: DialogRequest<T>;
  onChoose: (value: T) => void;
}

/** A modal question with a few buttons. */
export function ChoiceDialog<T extends string>({
  request,
  onChoose,
}: ChoiceDialogProps<T>) {
  const firstButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstButtonRef.current?.focus();
  }, [request]);

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-slate-900/30"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onChoose(request.cancelValue);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="choice-dialog-title"
        className="w-96 rounded-md bg-white p-5 shadow-lg"
      >
        <h2 id="choice-dialog-title" className="text-lg font-semibold">
          {request.title}
        </h2>
        <p className="mt-2 text-sm text-slate-700">{request.message}</p>
        <div className="mt-5 flex justify-end gap-2">
          {request.choices.map((choice, index) => (
            <button
              key={choice.value}
              ref={index === 0 ? firstButtonRef : undefined}
              type="button"
              onClick={() => {
                onChoose(choice.value);
              }}
              className={
                choice.primary
                  ? 'rounded bg-sky-700 px-3 py-1 text-sm font-medium text-white hover:bg-sky-800'
                  : 'rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100'
              }
            >
              {choice.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
