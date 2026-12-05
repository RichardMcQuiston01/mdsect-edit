import { useEffect, useState } from 'react';

import type { OutlineHeading } from '../../../shared/ipc.ts';
import {
  DialogError,
  DialogFrame,
  fieldClass,
  primaryButton,
  secondaryButton,
} from './DialogFrame.tsx';

interface LinkDialogProps {
  /** The open file, where the link goes. */
  source: string;
  /** Headings of the open file as edited, which may not be saved yet. */
  sourceHeadings: readonly OutlineHeading[];
  files: readonly string[];
  /** Called with Markdown such as `[Usage](./GUIDE.md#usage)`. */
  onInsert: (markdown: string) => void;
  onClose: () => void;
}

/** Headings a link can point at: the title and every section heading. */
function linkableHeadings(
  headings: readonly OutlineHeading[]
): OutlineHeading[] {
  return headings.filter((heading) => heading.section !== -1);
}

/** Escapes brackets so link text cannot end the link early. */
function escapeLinkText(text: string): string {
  return text.replace(/[[\]\\]/g, (match) => `\\${match}`);
}

/** Pick a file, then a section, and insert a correct relative link. */
export function LinkDialog({
  source,
  sourceHeadings,
  files,
  onInsert,
  onClose,
}: LinkDialogProps) {
  const [target, setTarget] = useState(source);
  const [headings, setHeadings] = useState<OutlineHeading[]>(() =>
    linkableHeadings(sourceHeadings)
  );
  const [slug, setSlug] = useState('');
  /** Null until the user types their own link text. */
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The open file uses its unsaved headings. Others are read from disk.
  useEffect(() => {
    if (target === source) return;
    let active = true;
    void window.mdsect.readFile(target).then((result) => {
      if (!active) return;
      if (!result.ok) {
        setError(result.error);
        setHeadings([]);
        return;
      }
      setError(null);
      setHeadings(
        result.value.outline.ok
          ? linkableHeadings(result.value.outline.value)
          : []
      );
    });
    return () => {
      active = false;
    };
  }, [target, source]);

  const title = headings.find((heading) => heading.level === 1);
  const sections = headings.filter((heading) => heading.level > 1);
  const chosen = sections.find((heading) => heading.slug === slug);
  const suggestedText = chosen?.text ?? title?.text ?? target;
  const linkText = text ?? suggestedText;
  const sameFileTop = target === source && slug === '';

  function chooseTarget(next: string): void {
    setTarget(next);
    setSlug('');
    if (next === source) setHeadings(linkableHeadings(sourceHeadings));
  }

  async function insert(): Promise<void> {
    setBusy(true);
    const result = await window.mdsect.linkTarget(source, target, slug);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onInsert(`[${escapeLinkText(linkText.trim())}](${result.value})`);
  }

  return (
    <DialogFrame
      title="Insert link"
      subtitle={`In ${source}, at the cursor`}
      onEscape={busy ? null : onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void insert()}
            disabled={busy || sameFileTop || linkText.trim() === ''}
            className={primaryButton}
          >
            Insert
          </button>
        </>
      }
    >
      <div className="mt-3 grid grid-cols-[7rem_1fr] items-center gap-2 text-sm">
        <label htmlFor="link-file">File</label>
        <select
          id="link-file"
          value={target}
          onChange={(event) => {
            chooseTarget(event.target.value);
          }}
          className={fieldClass}
        >
          {files.map((file) => (
            <option key={file} value={file}>
              {file === source ? `${file} (this file)` : file}
            </option>
          ))}
        </select>

        <label htmlFor="link-section">Section</label>
        <select
          id="link-section"
          value={slug}
          onChange={(event) => {
            setSlug(event.target.value);
          }}
          className={fieldClass}
        >
          <option value="">
            {target === source ? 'Pick a section' : 'Top of the file'}
          </option>
          {sections.map((heading) => (
            <option key={heading.slug} value={heading.slug}>
              {heading.level === 3 ? `- ${heading.text}` : heading.text}
            </option>
          ))}
        </select>

        <label htmlFor="link-text">Link text</label>
        <input
          id="link-text"
          value={linkText}
          onChange={(event) => {
            setText(event.target.value);
          }}
          className={fieldClass}
        />
      </div>
      <DialogError error={error} />
    </DialogFrame>
  );
}
