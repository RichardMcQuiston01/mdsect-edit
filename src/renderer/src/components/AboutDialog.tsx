import { useEffect, useState } from 'react';

import type { AppInfo } from '../../../shared/ipc.ts';
import { DialogError, DialogFrame, primaryButton } from './DialogFrame.tsx';

interface AboutDialogProps {
  onClose: () => void;
}

export const donateUrl = 'https://ko-fi.com/P1V529Z7ZP';
export const repositoryUrl =
  'https://github.com/RichardMcQuiston01/mdsect-edit';

const linkClass = 'text-sky-700 underline hover:text-sky-900';

/** Versions, links, and a way to support the project. */
export function AboutDialog({ onClose }: AboutDialogProps) {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void window.mdsect.appInfo().then((result) => {
      if (!active) return;
      if (result.ok) setInfo(result.value);
      else setError(result.error);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <DialogFrame
      title="About MDSect Editor"
      onEscape={onClose}
      footer={
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className={primaryButton}
        >
          Close
        </button>
      }
    >
      <div className="mt-3 space-y-3 text-sm">
        <p>
          Edit a folder of linked Markdown files. The layout rules come from the
          mdsect library.
        </p>
        {info && (
          <dl
            data-testid="about-versions"
            className="grid grid-cols-[8rem_1fr] gap-1"
          >
            <dt className="text-slate-600">Version</dt>
            <dd>{info.version}</dd>
            <dt className="text-slate-600">mdsect</dt>
            <dd>{info.mdsectVersion}</dd>
            <dt className="text-slate-600">Electron</dt>
            <dd>{info.electronVersion}</dd>
          </dl>
        )}
        <p>
          Source and issues:{' '}
          <a href={repositoryUrl} target="_blank" className={linkClass}>
            GitHub
          </a>
          . Licensed under Apache 2.0.
        </p>
        <p>
          If this app helps you, please think about a donation. It helps pay for
          development and AI credits.{' '}
          <a href={donateUrl} target="_blank" className={linkClass}>
            Buy Me a Coffee on Ko-fi
          </a>
        </p>
      </div>
      <DialogError error={error} />
    </DialogFrame>
  );
}
