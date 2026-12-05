import { useState } from 'react';

import type { AppSettings, AuthorDefaults } from '../../../shared/ipc.ts';
import {
  DialogError,
  DialogFrame,
  fieldClass,
  primaryButton,
  secondaryButton,
} from './DialogFrame.tsx';

interface SettingsDialogProps {
  settings: AppSettings;
  onSaved: (settings: AppSettings) => void;
  onClose: () => void;
}

const authorLabels: Record<keyof AuthorDefaults, string> = {
  authorName: 'Author name',
  authorEmail: 'Author email',
  website: 'Website',
  license: 'License',
};

/** The grade limit and the author details for new projects. */
export function SettingsDialog({
  settings,
  onSaved,
  onClose,
}: SettingsDialogProps) {
  const [gradeLimit, setGradeLimit] = useState(String(settings.gradeLimit));
  const [author, setAuthor] = useState(settings.author);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(): Promise<void> {
    setBusy(true);
    const result = await window.mdsect.saveSettings({
      gradeLimit: Number(gradeLimit),
      author,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved(result.value);
  }

  return (
    <DialogFrame
      title="Settings"
      onEscape={busy ? null : onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="submit"
            form="settings-form"
            disabled={busy}
            className={primaryButton}
          >
            Save
          </button>
        </>
      }
    >
      <form
        id="settings-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        className="mt-3 grid grid-cols-[8rem_1fr] items-center gap-2 text-sm"
      >
        <label htmlFor="settings-grade-limit">Grade limit</label>
        <input
          id="settings-grade-limit"
          type="number"
          min={1}
          max={20}
          step={0.5}
          value={gradeLimit}
          onChange={(event) => {
            setGradeLimit(event.target.value);
          }}
          className={`${fieldClass} w-24`}
        />
        <p className="col-span-2 text-xs text-slate-600">
          New projects use these details in their README.
        </p>
        {(Object.keys(authorLabels) as Array<keyof AuthorDefaults>).map(
          (name) => (
            <AuthorField
              key={name}
              name={name}
              value={author[name]}
              onChange={(value) => {
                setAuthor((current) => ({ ...current, [name]: value }));
              }}
            />
          )
        )}
      </form>
      <DialogError error={error} />
    </DialogFrame>
  );
}

function AuthorField({
  name,
  value,
  onChange,
}: {
  name: keyof AuthorDefaults;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = `settings-${name}`;
  return (
    <>
      <label htmlFor={id}>{authorLabels[name]}</label>
      <input
        id={id}
        type={name === 'authorEmail' ? 'email' : 'text'}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={fieldClass}
      />
    </>
  );
}
