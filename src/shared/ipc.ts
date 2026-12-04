/**
 * Types and channel names shared by the main process, the preload script, and
 * the renderer. Every message is plain JSON, and every call resolves to a
 * result the caller checks. Errors never cross the boundary as exceptions.
 */

/** A value the caller must check. Mirrors mdsect's own `Result`. */
export type IpcResult<T> =
  { ok: true; value: T } | { ok: false; error: string };

/** What the M0 wiring check reports back from mdsect. */
export interface MdsectProbe {
  /** Title of the sample document, as parsed by mdsect. */
  title: string;
  /** `##` headings, in page order, with the anchor mdsect gives each one. */
  sections: Array<{ text: string; slug: string }>;
  /** Line ending mdsect detected and kept: `LF` or `CRLF`. */
  eol: 'LF' | 'CRLF';
  /** True when parse then render gives back the input text unchanged. */
  roundTrips: boolean;
}

export const ipcChannels = {
  mdsectProbe: 'mdsect:probe',
} as const;

/** The API the preload script exposes to the renderer as `window.mdsect`. */
export interface EditorApi {
  probe(): Promise<IpcResult<MdsectProbe>>;
}
