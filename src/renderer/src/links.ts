/** Where a link in the preview points. */
export type LinkTarget =
  | { kind: 'anchor'; slug: string }
  | { kind: 'file'; path: string; slug: string | null }
  | { kind: 'external'; url: string }
  | { kind: 'unsupported' };

/** Joins and normalizes `/`-separated paths. Null if it climbs above the root. */
function joinProjectPath(fromFile: string, target: string): string | null {
  const parts = target.startsWith('/') ? [] : fromFile.split('/').slice(0, -1);
  for (const part of target.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (parts.length === 0) return null;
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.join('/');
}

/**
 * Works out what a link in `fromFile` points to. `fromFile` and the result
 * are paths relative to the project root.
 */
export function resolveLink(fromFile: string, href: string): LinkTarget {
  if (href.startsWith('#')) {
    return { kind: 'anchor', slug: decodeURIComponent(href.slice(1)) };
  }
  if (/^https?:\/\//i.test(href)) return { kind: 'external', url: href };
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: 'unsupported' };

  const [pathAndQuery = '', fragment] = href.split('#', 2);
  const filePart = decodeURIComponent(pathAndQuery.split('?')[0] ?? '');
  if (!filePart.toLowerCase().endsWith('.md')) return { kind: 'unsupported' };

  const path = joinProjectPath(fromFile, filePart);
  if (path === null || path === '') return { kind: 'unsupported' };
  return {
    kind: 'file',
    path,
    slug: fragment ? decodeURIComponent(fragment) : null,
  };
}
