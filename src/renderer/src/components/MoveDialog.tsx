import { useEffect, useState } from 'react';

import type {
  ChangePreview,
  ChangeReport,
  MovePlacement,
} from '../../../shared/ipc.ts';
import { FileChanges } from './FileChanges.tsx';

type PlacementKind = MovePlacement['kind'];

interface MoveDialogProps {
  source: string;
  /** A section heading, or `Section > Subsection`. */
  selector: string;
  files: readonly string[];
  initialDestination: string | null;
  onApplied: (report: ChangeReport) => void;
  onUndo: () => Promise<boolean>;
  onClose: () => void;
}

const placementLabels: Record<PlacementKind, string> = {
  end: 'At the end',
  after: 'After section',
  before: 'Before section',
  into: 'Inside section',
};

/** Pick where a section goes, preview every file change, then move. */
export function MoveDialog({
  source,
  selector,
  files,
  initialDestination,
  onApplied,
  onUndo,
  onClose,
}: MoveDialogProps) {
  const destinations = files.filter((file) => file !== source);
  const [destination, setDestination] = useState(
    initialDestination ?? destinations[0] ?? ''
  );
  const [destinationSections, setDestinationSections] = useState<string[]>([]);
  const [placementKind, setPlacementKind] = useState<PlacementKind>('end');
  const [placementHeading, setPlacementHeading] = useState('');
  const [stub, setStub] = useState(false);
  const [copy, setCopy] = useState(false);
  const [preview, setPreview] = useState<ChangePreview | null>(null);
  const [report, setReport] = useState<ChangeReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void window.mdsect.readFile(destination).then((result) => {
      if (!active) return;
      const headings = result.ok
        ? result.value.sections.map((section) => section.heading)
        : [];
      setPreview(null);
      setDestinationSections(headings);
      setPlacementHeading(headings[0] ?? '');
    });
    return () => {
      active = false;
    };
  }, [destination]);

  const verb = copy ? 'Copy' : 'Move';
  const needsHeading = placementKind !== 'end';

  async function runPreview(): Promise<void> {
    setBusy(true);
    const placement: MovePlacement = needsHeading
      ? { kind: placementKind, heading: placementHeading }
      : { kind: 'end' };
    const result = await window.mdsect.previewMove({
      source,
      destination,
      selectors: [selector],
      placement,
      stub,
      copy,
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

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-slate-900/30">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="move-dialog-title"
        className="flex max-h-[90vh] w-[44rem] flex-col rounded-md bg-white p-5 shadow-lg"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) onClose();
        }}
      >
        <h2 id="move-dialog-title" className="text-lg font-semibold">
          {report ? 'Move done' : `${verb} "${selector}"`}
        </h2>
        <p className="text-sm text-slate-600">From {source}</p>

        {!report && (
          <div className="mt-3 grid grid-cols-[8rem_1fr] items-center gap-2 text-sm">
            <label htmlFor="move-destination">To file</label>
            <select
              id="move-destination"
              value={destination}
              onChange={(event) => {
                setPreview(null);
                setDestination(event.target.value);
              }}
              className="rounded border border-slate-300 px-1 py-0.5"
            >
              {destinations.map((file) => (
                <option key={file} value={file}>
                  {file}
                </option>
              ))}
            </select>

            <label htmlFor="move-placement">Place it</label>
            <div className="flex gap-2">
              <select
                id="move-placement"
                value={placementKind}
                onChange={(event) => {
                  setPreview(null);
                  setPlacementKind(event.target.value as PlacementKind);
                }}
                className="rounded border border-slate-300 px-1 py-0.5"
              >
                {(Object.keys(placementLabels) as PlacementKind[]).map(
                  (kind) => (
                    <option
                      key={kind}
                      value={kind}
                      disabled={
                        kind !== 'end' && destinationSections.length === 0
                      }
                    >
                      {placementLabels[kind]}
                    </option>
                  )
                )}
              </select>
              {needsHeading && (
                <select
                  aria-label="Destination section"
                  value={placementHeading}
                  onChange={(event) => {
                    setPreview(null);
                    setPlacementHeading(event.target.value);
                  }}
                  className="min-w-0 flex-1 rounded border border-slate-300 px-1 py-0.5"
                >
                  {destinationSections.map((heading) => (
                    <option key={heading} value={heading}>
                      {heading}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <span>Options</span>
            <div className="flex gap-4">
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={copy}
                  onChange={(event) => {
                    setPreview(null);
                    setCopy(event.target.checked);
                    if (event.target.checked) setStub(false);
                  }}
                />
                Copy, and keep the original
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={stub}
                  disabled={copy}
                  onChange={(event) => {
                    setPreview(null);
                    setStub(event.target.checked);
                  }}
                />
                Leave a link behind
              </label>
            </div>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded bg-red-50 px-2 py-1 text-sm text-red-800"
          >
            {error}
          </p>
        )}

        {(preview ?? report) && (
          <div className="mt-3 min-h-0 flex-1 overflow-auto">
            {(preview ?? report)?.warnings.map((warning) => (
              <p
                key={warning}
                className="mb-2 rounded bg-amber-50 px-2 py-1 text-sm text-amber-800"
              >
                {warning}
              </p>
            ))}
            <p className="mb-2 text-sm">
              {report
                ? `${report.changes.length} file${report.changes.length === 1 ? ' was' : 's were'} changed.`
                : `${preview?.changes.length ?? 0} file${preview?.changes.length === 1 ? '' : 's'} will change. Nothing is written until you click ${verb}.`}
            </p>
            <FileChanges changes={(report ?? preview)?.changes ?? []} />
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2">
          {report ? (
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
                className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
              >
                Undo move
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded bg-sky-700 px-3 py-1 text-sm font-medium text-white hover:bg-sky-800"
              >
                Close
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void runPreview()}
                disabled={
                  busy ||
                  destination === '' ||
                  (needsHeading && placementHeading === '')
                }
                className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-40"
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => void apply()}
                disabled={busy || preview === null}
                className="rounded bg-sky-700 px-3 py-1 text-sm font-medium text-white hover:bg-sky-800 disabled:bg-slate-300"
              >
                {verb}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
