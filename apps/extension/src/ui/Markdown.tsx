import { Fragment, type ReactNode } from 'react';
import { parseMarkdown, type Block, type Inline } from '@specter/core';

/**
 * Renders bundled help markdown as React elements (Spec 12 R4). Text is always inserted as text; there is
 * no HTML path. `help:<slug>` links go to the Help article route.
 */
function inlineNodes(xs: Inline[], articleHref: (slug: string) => string): ReactNode {
  return xs.map((x, i) => {
    if (x.type === 'strong') return <strong key={i} className="font-semibold text-fg">{x.text}</strong>;
    if (x.type === 'code') return <code key={i} className="rounded bg-inset px-1 font-mono text-[0.92em] text-fg">{x.text}</code>;
    if (x.type === 'link') {
      const external = x.href.startsWith('https:');
      const href = x.href.startsWith('help:') ? articleHref(x.href.slice(5)) : x.href;
      return (
        <a
          key={i}
          href={href}
          className="text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {x.text}
        </a>
      );
    }
    return <Fragment key={i}>{x.text}</Fragment>;
  });
}

export function Markdown({
  source,
  blocks,
  articleHref = (slug) => `#article/${slug}`,
}: {
  source?: string;
  blocks?: Block[];
  articleHref?: (slug: string) => string;
}) {
  const list = blocks ?? parseMarkdown(source ?? '');
  return (
    <div className="space-y-4 text-body leading-relaxed text-muted">
      {list.map((b, i) => {
        if (b.type === 'heading') {
          return b.level === 2 ? (
            <h2 key={i} id={b.id} className="scroll-mt-6 pt-2 text-h3 font-semibold text-fg">
              {b.text}
            </h2>
          ) : (
            <h3 key={i} id={b.id} className="scroll-mt-6 text-h4 font-semibold text-fg">
              {b.text}
            </h3>
          );
        }
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i} className={`space-y-2 pl-6 ${b.ordered ? 'list-decimal' : 'list-disc'}`}>
              {b.items.map((item, j) => (
                <li key={j}>{inlineNodes(item, articleHref)}</li>
              ))}
            </Tag>
          );
        }
        return <p key={i}>{inlineNodes(b.inlines, articleHref)}</p>;
      })}
    </div>
  );
}
