/**
 * A small markdown reader for Specter's bundled help content (Spec 12 R4). It returns plain data that the
 * UI turns into React elements, so nothing is ever inserted as HTML. Only a subset is understood; anything
 * else stays as text.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; text: string }
  | { type: 'code'; text: string }
  /** `href` is `help:<slug>`, `#<anchor>` or an `https:` address. Other links are kept as text. */
  | { type: 'link'; text: string; href: string };

export type Block =
  | { type: 'heading'; level: 2 | 3; text: string; id: string }
  | { type: 'paragraph'; inlines: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] };

/** Anchor id for a help heading: "4. No warranty & liability" → "no-warranty-liability". */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/^[\d.\s]+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SAFE_HREF = /^(help:[a-z0-9-]+|#[a-z0-9-]+|https:\/\/[^\s"'<>]+)$/i;

/** Bold, code and links inside a line. Unclosed markers stay as text. */
export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  const pushText = (text: string) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last?.type === 'text') last.text += text;
    else out.push({ type: 'text', text });
  };
  const pattern = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let at = 0;
  for (let m = pattern.exec(src); m; m = pattern.exec(src)) {
    pushText(src.slice(at, m.index));
    if (m[1] !== undefined) out.push({ type: 'strong', text: m[1] });
    else if (m[2] !== undefined) out.push({ type: 'code', text: m[2] });
    else if (m[3] !== undefined && m[4] !== undefined) {
      if (SAFE_HREF.test(m[4])) out.push({ type: 'link', text: m[3], href: m[4] });
      else pushText(m[3]);
    }
    at = m.index + m[0].length;
  }
  pushText(src.slice(at));
  return out;
}

/** Parses the supported subset into blocks. Blank lines separate paragraphs; list items are one line each. */
export function parseMarkdown(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: Inline[][] } | null = null;

  const flushPara = () => {
    if (para.length) blocks.push({ type: 'paragraph', inlines: parseInline(para.join(' ')) });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: 'list', ...list });
    list = null;
  };

  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      flushPara();
      flushList();
      const text = heading[2]!.trim();
      blocks.push({ type: 'heading', level: heading[1]!.length as 2 | 3, text, id: headingId(text) });
      continue;
    }
    const bullet = /^[-*]\s+(.+)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(line);
    if (bullet || numbered) {
      flushPara();
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push(parseInline((bullet ?? numbered)![1]!));
      continue;
    }
    // A top-level "# Title" is not used in help content; treat it as text.
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return blocks;
}

/** The text of blocks without markup, for search. */
export function plainText(blocks: Block[]): string {
  const inline = (xs: Inline[]) => xs.map((x) => x.text).join('');
  return blocks
    .map((b) => (b.type === 'heading' ? b.text : b.type === 'paragraph' ? inline(b.inlines) : b.items.map(inline).join(' ')))
    .join('\n');
}
