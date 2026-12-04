import { useEffect, useState } from 'react';

import type { IpcResult, MdsectProbe } from '../../shared/ipc.ts';

export function App() {
  const [probe, setProbe] = useState<IpcResult<MdsectProbe> | null>(null);

  useEffect(() => {
    let active = true;
    void window.mdsect.probe().then((result) => {
      if (active) setProbe(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="app">
      <h1>MDSect Editor</h1>
      <section aria-live="polite" data-testid="probe">
        {probe === null && <p>Checking mdsect...</p>}
        {probe?.ok === false && <p className="error">{probe.error}</p>}
        {probe?.ok === true && (
          <>
            <p className="ok">
              mdsect is wired up. It parsed &ldquo;{probe.value.title}&rdquo; (
              {probe.value.eol},{' '}
              {probe.value.roundTrips
                ? 'round trip exact'
                : 'round trip changed the text'}
              ).
            </p>
            <ul>
              {probe.value.sections.map((section) => (
                <li key={section.slug}>
                  {section.text} <code>#{section.slug}</code>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
