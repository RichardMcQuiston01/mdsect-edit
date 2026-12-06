import { useState } from 'react';

import type { ChangePreview, ChangeReport } from '../../../shared/ipc.ts';
import {
  DialogError,
  DialogFrame,
  primaryButton,
  secondaryButton,
} from './DialogFrame.tsx';
import { FileChanges } from './FileChanges.tsx';

interface RestyleDialogProps {
  path: string;
  onApplied: (report: ChangeReport) => void;
  onUndo: () => Promise<boolean>;
  onClose: () => void;
}

/** Preview mdsect's restyle of one file, then write it. */
export function RestyleDialog({
  path,
  onApplied,
  onUndo,
  onClose,
}: RestyleDialogProps) {
  const isReadme = path.toLowerCase() === 'readme.md';
  const [backLink, setBackLink] = useState(!isReadme);
  const [toc, setToc] = useState(isReadme);
  const [preview, setPreview] = useState<ChangePreview | null>(null);
  const [report, setReport] = useState<ChangeReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function runPreview(): Promise<void> {
    setBusy(true);
    const result = await window.mdsect.previewRestyle({
      path,
      backLabel: backLink ? 'README' : null,
      toc,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setPreview(result.value);
  }

  async function apply(): Promise<void> {
    if (!preview) return;
    setBusy(true);
    const result = await window.mdsect.applyChange(preview.previewId);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      setPreview(null);
      return;
    }
    setError(null);
    setReport(result.value);
    onApplied(result.value);
  }

  const shown = report ?? preview;
  const nothingToDo = preview !== null && preview.changes.length === 0;

  return (
    <DialogFrame
      title={report ? 'Restyle done' : `Restyle ${path}`}
      subtitle="Brings the file into the standard layout: top menu, Back to Top links, and footer."
      width="w-[44rem]"
      onEscape={busy ? null : onClose}
      footer={
        report ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void onUndo().then((undone) => {
                  setBusy(false);
                  if (undone) onClose();
                });
              }}
              className={secondaryButton}
            >
              Undo restyle
            </button>
            <button type="button" onClick={onClose} className={primaryButton}>
              Close
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className={secondaryButton}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void runPreview()}
              disabled={busy}
              className={secondaryButton}
            >
              Preview
            </button>
            <button
              type="button"
              onClick={() => void apply()}
              disabled={busy || preview === null || nothingToDo}
              className={primaryButton}
            >
              Restyle
            </button>
          </>
        )
      }
    >
      {!report && (
        <div className="mt-3 flex gap-4 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={backLink}
              disabled={isReadme}
              onChange={(event) => {
                setPreview(null);
                setBackLink(event.target.checked);
              }}
            />
            Add a Back to README link
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={toc}
              onChange={(event) => {
                setPreview(null);
                setToc(event.target.checked);
              }}
            />
            Menu in a Table of Contents section
          </label>
        </div>
      )}

      <DialogError error={error} />

      {shown && (
        <div className="mt-3 min-h-0 flex-1 overflow-auto">
          <p className="mb-2 text-sm">
            {report
              ? `${path} was restyled.`
              : nothingToDo
                ? `${path} is already in the layout. Nothing to change.`
                : 'Nothing is written until you click Restyle.'}
          </p>
          <FileChanges changes={shown.changes} />
        </div>
      )}
    </DialogFrame>
  );
}
