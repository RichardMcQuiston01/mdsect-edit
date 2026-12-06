import { useState, type SyntheticEvent } from 'react';

interface AddSectionFormProps {
  /** Where the new section goes, for the hint. Null means at the end. */
  after: string | null;
  disabled: boolean;
  onAdd: (heading: string) => Promise<boolean>;
}

export function AddSectionForm({
  after,
  disabled,
  onAdd,
}: AddSectionFormProps) {
  const [heading, setHeading] = useState('');

  async function handleSubmit(
    event: SyntheticEvent<HTMLFormElement, SubmitEvent>
  ) {
    event.preventDefault();
    if (heading.trim() === '') return;
    if (await onAdd(heading.trim())) setHeading('');
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="flex gap-1 border-t border-slate-200 p-2"
    >
      <input
        type="text"
        value={heading}
        onChange={(event) => {
          setHeading(event.target.value);
        }}
        disabled={disabled}
        placeholder={after ? `New section after ${after}` : 'New section'}
        aria-label="New section heading"
        className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-0.5 text-sm"
      />
      <button
        type="submit"
        disabled={disabled || heading.trim() === ''}
        className="rounded border border-slate-300 px-2 text-sm hover:bg-slate-100 disabled:opacity-40"
      >
        Add
      </button>
    </form>
  );
}
