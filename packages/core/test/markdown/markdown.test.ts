import { describe, expect, it } from 'vitest';
import { headingId, parseInline, parseMarkdown, plainText } from '../../src';

describe('parseMarkdown (Spec 12 R4)', () => {
  it('reads headings, paragraphs and both kinds of list', () => {
    const blocks = parseMarkdown(
      ['## 1. Using Specter', 'Specter reads', 'agreements.', '', '- one', '- two', '', '1. first', '2. second', '### Notes'].join('\n'),
    );
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'list', 'heading']);
    expect(blocks[0]).toEqual({ type: 'heading', level: 2, text: '1. Using Specter', id: 'using-specter' });
    expect(blocks[1]).toEqual({ type: 'paragraph', inlines: [{ type: 'text', text: 'Specter reads agreements.' }] });
    expect(blocks[2]).toMatchObject({ type: 'list', ordered: false, items: [[{ text: 'one' }], [{ text: 'two' }]] });
    expect(blocks[3]).toMatchObject({ type: 'list', ordered: true });
    expect(blocks[4]).toMatchObject({ type: 'heading', level: 3, id: 'notes' });
  });

  it('reads bold, code and allowed links, and keeps unsafe links and HTML as text', () => {
    expect(parseInline('Press **Analyze** then `Esc`.')).toEqual([
      { type: 'text', text: 'Press ' },
      { type: 'strong', text: 'Analyze' },
      { type: 'text', text: ' then ' },
      { type: 'code', text: 'Esc' },
      { type: 'text', text: '.' },
    ]);
    expect(parseInline('See [keys](help:get-api-key) and [the repo](https://github.com/x).')).toEqual([
      { type: 'text', text: 'See ' },
      { type: 'link', text: 'keys', href: 'help:get-api-key' },
      { type: 'text', text: ' and ' },
      { type: 'link', text: 'the repo', href: 'https://github.com/x' },
      { type: 'text', text: '.' },
    ]);
    // The unsafe link keeps only its text; raw HTML stays as literal text (React escapes it).
    expect(parseInline('[x](javascript:alert(1)) <b>hi</b>')).toEqual([{ type: 'text', text: 'x) <b>hi</b>' }]);
  });

  it('gives plain text for search and stable heading ids', () => {
    expect(plainText(parseMarkdown('## Title\nSome **bold** text.\n\n- item'))).toBe('Title\nSome bold text.\nitem');
    expect(headingId('5. No warranty & limited liability')).toBe('no-warranty-limited-liability');
  });
});
