import { useEffect, useMemo, useRef, type MouseEvent } from 'react';

import type { MarkdownFile } from '../../../shared/ipc.ts';
import { resolveLink } from '../links.ts';
import { renderMarkdown } from '../markdown.ts';

/** A request to scroll to a heading. `requestId` makes repeat clicks work. */
export interface ScrollRequest {
  slug: string;
  requestId: number;
}

interface PreviewProps {
  file: MarkdownFile;
  scrollRequest: ScrollRequest | null;
  onScrollTo: (slug: string) => void;
  onOpenFile: (path: string, slug: string | null) => void;
}

export function Preview({
  file,
  scrollRequest,
  onScrollTo,
  onOpenFile,
}: PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const html = useMemo(
    () => renderMarkdown(file.text, file.outline.ok ? file.outline.value : []),
    [file]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (scrollRequest === null) {
      container.scrollTop = 0;
      return;
    }
    const target = container.querySelector(
      `[id="${CSS.escape(scrollRequest.slug)}"]`
    );
    target?.scrollIntoView({ block: 'start' });
  }, [html, scrollRequest]);

  // Links never navigate the window. Each kind is handled here instead.
  function handleClick(event: MouseEvent<HTMLDivElement>): void {
    if (!(event.target instanceof Element)) return;
    const anchor = event.target.closest('a');
    if (!anchor) return;
    event.preventDefault();
    const target = resolveLink(file.path, anchor.getAttribute('href') ?? '');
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
      className="markdown-preview flex-1 overflow-auto px-8 py-6"
      // markdown-it runs with html: false, so file text cannot inject HTML.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
