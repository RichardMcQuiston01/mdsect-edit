/** Vite's own default port for the renderer dev server. */
export const defaultDevPort = 5173;

/** The `.env` setting that picks the renderer dev server's port. */
export const devPortVariable = 'MDSECT_DEV_PORT';

/**
 * Reads the dev server port from the `.env` value. A blank or missing value
 * means Vite's default port. Anything else must be a whole number from 1024
 * to 65535, so a typo fails at start instead of silently using another port.
 */
export function parseDevPort(
  value: string | undefined
): { ok: true; value: number | null } | { ok: false; error: string } {
  const text = value?.trim() ?? '';
  if (text === '') return { ok: true, value: null };
  const port = Number(text);
  if (!/^\d+$/.test(text) || port < 1024 || port > 65535) {
    return {
      ok: false,
      error: `${devPortVariable} is "${text}". Set it to a whole number from 1024 to 65535, or remove it to use port ${defaultDevPort}.`,
    };
  }
  return { ok: true, value: port };
}
