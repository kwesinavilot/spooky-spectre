import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Static accessibility and safety checks over every component file (Spec 13, design steering §9 and §10).
 * They catch the mistakes a review misses: an interactive element without a visible focus style, a raw
 * button without a type, a clickable div, a removed outline, or HTML inserted from a string.
 */

const here = dirname(fileURLToPath(import.meta.url));
const roots = [resolve(here, '../entrypoints'), resolve(here, '../src'), resolve(here, '../../../packages/ui/src')];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

/** Source without comments, so a `<button>` mentioned in a doc comment is not read as one. */
function withoutComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
}

const files = roots.flatMap(tsxFiles).map((path) => ({
  name: relative(resolve(here, '../../..'), path).replace(/\\/g, '/'),
  src: withoutComments(readFileSync(path, 'utf8')),
}));

/** Opening JSX tags of the given element, read up to the `>` that is outside any `{...}`. */
function openingTags(src: string, tag: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}(?=[\\s>])`, 'g');
  for (let m = re.exec(src); m; m = re.exec(src)) {
    let depth = 0;
    let i = m.index + m[0].length;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    out.push(src.slice(m.index, i + 1));
  }
  return out;
}

/** A focus style written out, or one of the shared constants that hold it. */
const hasFocusStyle = (tag: string) => /focus-visible|focusRing|fieldClass|\bFOCUS\b/.test(tag);

describe('accessibility and safety in components (Spec 13)', () => {
  it('finds the component files', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it('gives every raw button a type and a visible focus style', () => {
    const bad = files.flatMap(({ name, src }) =>
      openingTags(src, 'button')
        .filter((t) => !/\btype=/.test(t) || !hasFocusStyle(t))
        .map((t) => `${name}: ${t.slice(0, 80)}`),
    );
    expect(bad).toEqual([]);
  });

  it('gives inputs, selects, textareas and summaries a visible focus style', () => {
    const bad = files.flatMap(({ name, src }) =>
      ['input', 'select', 'textarea', 'summary'].flatMap((tag) =>
        openingTags(src, tag)
          .filter((t) => !hasFocusStyle(t) && !/\{\.\.\.props\}/.test(t))
          .map((t) => `${name}: ${t.slice(0, 80)}`),
      ),
    );
    expect(bad).toEqual([]);
  });

  it('never removes the focus outline', () => {
    const bad = files.filter(({ src }) => /outline-none|outline:\s*none/.test(src)).map((f) => f.name);
    expect(bad).toEqual([]);
  });

  it('has no clickable div, span, li or p', () => {
    const bad = files.flatMap(({ name, src }) =>
      ['div', 'span', 'li', 'p'].flatMap((tag) =>
        openingTags(src, tag)
          .filter((t) => /\bonClick=/.test(t))
          .map((t) => `${name}: ${t.slice(0, 80)}`),
      ),
    );
    expect(bad).toEqual([]);
  });

  it('never inserts HTML from a string', () => {
    const bad = files.filter(({ src }) => /dangerouslySetInnerHTML/.test(src)).map((f) => f.name);
    expect(bad).toEqual([]);
  });

  it('gives every image alternative text', () => {
    const bad = files.flatMap(({ name, src }) =>
      openingTags(src, 'img').filter((t) => !/\balt=/.test(t)).map((t) => `${name}: ${t}`),
    );
    expect(bad).toEqual([]);
  });

  it('opens external links safely', () => {
    const bad = files.flatMap(({ name, src }) =>
      openingTags(src, 'a')
        .filter((t) => /target="_blank"/.test(t) && !/noopener/.test(t))
        .map((t) => `${name}: ${t.slice(0, 80)}`),
    );
    expect(bad).toEqual([]);
  });
});
