import { useState } from 'react';

import type { CreatedFile } from '../../../shared/ipc.ts';
import {
  DialogError,
  DialogFrame,
  fieldClass,
  primaryButton,
  secondaryButton,
} from './DialogFrame.tsx';

interface NewFileDialogProps {
  onCreated: (created: CreatedFile) => void;
  onClose: () => void;
}

/** `docs/setup-guide.md` becomes `Setup Guide`. The user can change it. */
export function titleFromPath(path: string): string {
  const name = path.split('/').pop() ?? '';
  return name
    .replace(/\.md$/i, '')
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/** Adds `.md` when the name has no extension. */
export function withMarkdownExtension(path: string): string {
  const trimmed = path.trim();
  return trimmed === '' || /\.md$/i.test(trimmed) ? trimmed : `${trimmed}.md`;
}

/** Name a new linked file. It starts with a title and a Back to README link. */
export function NewFileDialog({ onCreated, onClose }: NewFileDialogProps) {
  const [path, setPath] = useState('');
  const [title, setTitle] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fullPath = withMarkdownExtension(path.replace(/\\/g, '/'));
  const shownTitle = title ?? titleFromPath(fullPath);

  async function create(): Promise<void> {
    setBusy(true);
    const result = await window.mdsect.createFile({
      path: fullPath,
      title: shownTitle,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCreated(result.value);
  }

  return (
    <DialogFrame
      title="New file"
      subtitle="A linked file with a title and a Back to README link."
      onEscape={busy ? null : onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="submit"
            form="new-file-form"
            disabled={busy || fullPath === '' || shownTitle.trim() === ''}
            className={primaryButton}
          >
            Create
          </button>
        </>
      }
    >
      <form
        id="new-file-form"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
        className="mt-3 grid grid-cols-[7rem_1fr] items-center gap-2 text-sm"
      >
        <label htmlFor="new-file-path">File name</label>
        <input
          id="new-file-path"
          value={path}
          placeholder="docs/SETUP.md"
          autoFocus
          onChange={(event) => {
            setPath(event.target.value);
          }}
          className={fieldClass}
        />
        <label htmlFor="new-file-title">Title</label>
        <input
          id="new-file-title"
          value={shownTitle}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
          className={fieldClass}
        />
      </form>
      <DialogError error={error} />
    </DialogFrame>
  );
}
