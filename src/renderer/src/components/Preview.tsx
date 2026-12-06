import { useEffect, useMemo, useRef, type MouseEvent } from 'react';

import type { OutlineHeading } from '../../../shared/ipc.ts';
import { resolveLink } from '../links.ts';
import { renderMarkdown } from '../markdown.ts';

/** A request to scroll to a heading. `requestId` makes repeat clicks work. */
export interface ScrollRequest {
  slug: string;
  requestId: number;
}

interface PreviewProps {
  /** Path of the file, relative to the project, for resolving links. */
  path: string;
  text: string;
  headings: readonly OutlineHeading[];
  scrollRequest: ScrollRequest | null;
  onScrollTo: (slug: string) => void;
  onOpenFile: (path: string, slug: string | null) => void;
}

export function Preview({
  path,
  text,
  headings,
  scrollRequest,
  onScrollTo,
  onOpenFile,
}: PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const html = useMemo(() => renderMarkdown(text, headings), [text, headings]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (scrollRequest === null) return;
    const target = container.querySelector(
      `[id="${CSS.escape(scrollRequest.slug)}"]`
    );
    target?.scrollIntoView({ block: 'start' });
  }, [scrollRequest]);

  // A different file starts at the top.
  useEffect(() => {
    if (containerRef.current) containerRef.current.scrollTop = 0;
  }, [path]);

  // Links never navigate the window. Each kind is handled here instead.
  function handleClick(event: MouseEvent<HTMLDivElement>): void {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest('a');
    if (!anchor) return;
    event.preventDefault();
    const target = resolveLink(path, anchor.getAttribute('href') ?? '');
    switch (target.kind) {
      case 'anchor':
        onScrollTo(target.slug);
        break;
      case 'file':
        onOpenFile(target.path, target.slug);
        break;
      case 'external':
        window.open(target.url, '_blank', 'noopener');
        break;
      case 'unsupported':
        break;
    }
  }

  return (
    <div
      ref={containerRef}
      data-testid="preview"
      onClick={handleClick}
      className="markdown-preview min-w-0 flex-1 overflow-auto px-8 py-6"
      // markdown-it runs with html: false, so file text cannot inject HTML.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
