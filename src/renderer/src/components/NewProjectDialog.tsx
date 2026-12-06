import { useEffect, useState } from 'react';

import type { CreatedFile, NewProjectRequest } from '../../../shared/ipc.ts';
import {
  DialogError,
  DialogFrame,
  fieldClass,
  primaryButton,
  secondaryButton,
} from './DialogFrame.tsx';

interface NewProjectDialogProps {
  onCreated: (created: CreatedFile) => void;
  onClose: () => void;
}

const fieldLabels: Record<keyof NewProjectRequest, string> = {
  title: 'Title',
  authorName: 'Author name',
  authorEmail: 'Author email',
  website: 'Website',
  license: 'License',
};

const emptyRequest: NewProjectRequest = {
  title: '',
  authorName: '',
  authorEmail: '',
  website: '',
  license: '',
};

/** Fill in the README details, then pick a folder for the new project. */
export function NewProjectDialog({
  onCreated,
  onClose,
}: NewProjectDialogProps) {
  const [request, setRequest] = useState(emptyRequest);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Fill in what the last new project used, unless the user typed already.
  useEffect(() => {
    let active = true;
    void window.mdsect.getSettings().then((result) => {
      if (!active || !result.ok) return;
      const saved = result.value.author;
      setRequest((current) => ({
        title: current.title,
        authorName: current.authorName || saved.authorName,
        authorEmail: current.authorEmail || saved.authorEmail,
        website: current.website || saved.website,
        license: current.license || saved.license,
      }));
    });
    return () => {
      active = false;
    };
  }, []);

  async function create(): Promise<void> {
    setBusy(true);
    const result = await window.mdsect.newProject(request);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.value !== null) onCreated(result.value);
  }

  const ready =
    request.authorName.trim() !== '' && request.authorEmail.trim() !== '';

  return (
    <DialogFrame
      title="New project"
      subtitle="Writes a README.md from the standard template into a folder you pick."
      onEscape={busy ? null : onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="submit"
            form="new-project-form"
            disabled={busy || !ready}
            className={primaryButton}
          >
            Choose folder and create
          </button>
        </>
      }
    >
      <form
        id="new-project-form"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
        className="mt-3 grid grid-cols-[7rem_1fr] items-center gap-2 text-sm"
      >
        {(Object.keys(fieldLabels) as Array<keyof NewProjectRequest>).map(
          (name) => (
            <FieldRow
              key={name}
              name={name}
              value={request[name]}
              placeholder={
                name === 'title'
                  ? 'The folder name'
                  : name === 'license'
                    ? 'Apache 2'
                    : ''
              }
              onChange={(value) => {
                setRequest((current) => ({ ...current, [name]: value }));
              }}
            />
          )
        )}
      </form>
      <DialogError error={error} />
    </DialogFrame>
  );
}

function FieldRow({
  name,
  value,
  placeholder,
  onChange,
}: {
  name: keyof NewProjectRequest;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  const id = `new-project-${name}`;
  return (
    <>
      <label htmlFor={id}>{fieldLabels[name]}</label>
      <input
        id={id}
        type={name === 'authorEmail' ? 'email' : 'text'}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={fieldClass}
      />
    </>
  );
}
