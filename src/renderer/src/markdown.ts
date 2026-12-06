import MarkdownIt from 'markdown-it';

import type { OutlineHeading } from '../../shared/ipc.ts';

// Raw HTML stays off: file text is untrusted and is shown as Markdown only.
const markdownIt = new MarkdownIt({ html: false, linkify: true });

/**
 * Renders Markdown to HTML. Each heading gets the id mdsect gave it, so
 * anchors in the preview match the anchors mdsect writes into menus.
 * Headings are matched to the outline in page order, by level and text.
 */
export function renderMarkdown(
  text: string,
  headings: readonly OutlineHeading[]
): string {
  const env = {};
  const tokens = markdownIt.parse(text, env);
  let nextHeading = 0;
  tokens.forEach((token, index) => {
    if (token.type !== 'heading_open') return;
    const level = Number(token.tag.slice(1));
    const headingText = tokens[index + 1]?.content.trim() ?? '';
    for (let i = nextHeading; i < headings.length; i++) {
      const heading = headings[i];
      if (heading?.level === level && heading.text === headingText) {
        token.attrSet('id', heading.slug);
        nextHeading = i + 1;
        break;
      }
    }
  });
  return markdownIt.renderer.render(tokens, markdownIt.options, env);
}
