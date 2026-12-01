import { useMemo, useState } from 'react';
import { parseMarkdown, type Block } from '@specter/core';
import {
  COMING_LATER,
  getArticle,
  HELP_ARTICLES,
  HELP_CATEGORIES,
  LEGAL_BODIES,
  QUICK_START,
  questions,
  RELEASES,
  searchHelp,
  SUPPORT_URL,
  type LegalPage as LegalName,
} from '@specter/help';
import { Card, Chip, Eyebrow, SearchField } from '@specter/ui';
import { Markdown } from '../../src/ui/Markdown';

const LAST_UPDATED = '31 October 2026';

function PageTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mb-8">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 tabIndex={-1} className="mt-3 font-display text-h1 font-semibold text-fg">
        {title}
      </h1>
    </div>
  );
}

const linkClass =
  'text-ghost underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost';

/* ---------------------------------------------------------------- Help */

export function HelpHome() {
  const [q, setQ] = useState('');
  const results = useMemo(() => searchHelp(q), [q]);
  const faq = useMemo(() => questions(), []);
  const searching = q.trim().length > 1;

  return (
    <div className="max-w-[1120px]">
      <PageTitle eyebrow="Help" title="How can we help?" />
      <SearchField
        label="Search help"
        placeholder="Search help, for example: cookie banner"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      {searching ? (
        <section aria-labelledby="results-title" className="mt-8 space-y-3">
          <h2 id="results-title" className="text-h3 font-semibold" aria-live="polite">
            {results.length === 0 ? 'Nothing matches' : `${results.length} ${results.length === 1 ? 'result' : 'results'}`}
          </h2>
          {results.length === 0 ? <p className="text-muted">Try other words, or browse the articles below.</p> : null}
          <ul className="space-y-3">
            {results.map((r) =>
              r.type === 'article' ? (
                <li key={`a:${r.slug}`}>
                  <Card>
                    <a href={`#article/${r.slug}`} className={`text-h4 font-semibold ${linkClass}`}>
                      {r.title}
                    </a>
                    <p className="mt-1 text-small text-muted">{r.description}</p>
                  </Card>
                </li>
              ) : (
                <li key={`q:${r.question}`}>
                  <Card>
                    <p className="text-h4 font-semibold text-fg">{r.question}</p>
                    <div className="mt-2">
                      <Markdown source={r.answer} />
                    </div>
                  </Card>
                </li>
              ),
            )}
          </ul>
        </section>
      ) : (
        <>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {QUICK_START.map((s, i) => (
              <li key={s.slug}>
                <Card className="h-full">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-lavender text-small font-semibold text-ghost" aria-hidden="true">
                    {i + 1}
                  </span>
                  <a href={`#article/${s.slug}`} className="mt-3 block text-h4 font-semibold text-fg hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost">
                    {s.title}
                  </a>
                  <p className="mt-1 text-body text-muted">{s.text}</p>
                </Card>
              </li>
            ))}
          </ol>

          <h2 className="mt-10 text-caption font-semibold uppercase tracking-[0.14em] text-muted">Common questions</h2>
          <div className="mt-4 space-y-3">
            {faq.map((f, i) => (
              <details key={f.question} open={i === 0} className="group rounded-card border border-line bg-surface p-4">
                <summary className="min-h-[44px] cursor-pointer list-none text-h4 font-semibold text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost">
                  <span aria-hidden="true" className="mr-2 inline-block transition-transform group-open:rotate-90">
                    ▸
                  </span>
                  {f.question}
                </summary>
                <div className="mt-3">
                  <Markdown source={f.answer} />
                </div>
              </details>
            ))}
          </div>

          <h2 className="mt-10 text-caption font-semibold uppercase tracking-[0.14em] text-muted">Articles</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {HELP_CATEGORIES.map((cat) => (
              <Card key={cat}>
                <h3 className="mb-3 text-h4 font-semibold text-fg">{cat}</h3>
                <ul className="space-y-3">
                  {HELP_ARTICLES.filter((a) => a.category === cat).map((a) => (
                    <li key={a.slug}>
                      <a href={`#article/${a.slug}`} className={linkClass}>
                        {a.title}
                      </a>
                      <p className="text-small text-muted">{a.description}</p>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </>
      )}

      <Contact />
    </div>
  );
}

function Contact() {
  return (
    <Card className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-h4 font-semibold text-fg">Still stuck?</p>
          <p className="text-body text-muted">
            Specter is an open-source project. Questions and problems go to its public issue tracker. Do not post keys or
            personal details there.
          </p>
        </div>
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center rounded-control border border-lavender px-4 font-semibold text-fg hover:bg-surface-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ghost"
        >
          Report a problem
        </a>
      </div>
    </Card>
  );
}

/* ---------------------------------------------------------------- Article */

export function ArticlePage({ slug }: { slug: string }) {
  const article = getArticle(slug);
  if (!article) {
    return (
      <div className="max-w-[720px]">
        <PageTitle eyebrow="Help" title="Article not found" />
        <p className="text-muted">
          This article does not exist. <a href="#help" className={linkClass}>Back to Help</a>
        </p>
      </div>
    );
  }
  const related = HELP_ARTICLES.filter((a) => a.category === article.category && a.slug !== slug).slice(0, 3);
  return (
    <article className="max-w-[720px]">
      <p className="mb-4">
        <a href="#help" className={linkClass}>
          Help
        </a>
        <span className="text-muted"> · {article.category}</span>
      </p>
      <PageTitle eyebrow={article.category} title={article.title} />
      <Markdown source={article.body} />
      {related.length > 0 ? (
        <Card className="mt-10">
          <h2 className="mb-3 text-h4 font-semibold text-fg">More in {article.category}</h2>
          <ul className="space-y-2">
            {related.map((a) => (
              <li key={a.slug}>
                <a href={`#article/${a.slug}`} className={linkClass}>
                  {a.title}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      <p className="mt-6 text-caption text-muted">Informational assistance, not legal advice.</p>
    </article>
  );
}

/* ---------------------------------------------------------------- Terms and Privacy */

export function LegalPage({ page }: { page: LegalName }) {
  const blocks: Block[] = useMemo(() => parseMarkdown(LEGAL_BODIES[page]), [page]);
  const toc = blocks.filter((b): b is Extract<Block, { type: 'heading' }> => b.type === 'heading' && b.level === 2);
  const title = page === 'terms' ? 'Terms of Service' : 'Privacy Policy';
  return (
    <div className="grid gap-10 lg:grid-cols-[280px_minmax(0,640px)]">
      <nav aria-label={`${title} sections`} className="lg:sticky lg:top-6 lg:self-start">
        <ol className="space-y-1">
          {toc.map((h) => (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                onClick={(e) => {
                  // Keep the page route in the address; scroll to the section instead.
                  e.preventDefault();
                  document.getElementById(h.id)?.scrollIntoView({ block: 'start' });
                  (document.getElementById(h.id) as HTMLElement | null)?.focus?.();
                }}
                className="flex min-h-[44px] items-center rounded-control px-3 text-body text-muted hover:bg-surface-2 hover:text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
              >
                {h.text}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <article>
        <PageTitle eyebrow="Plain-language draft" title={title} />
        <p className="-mt-4 mb-8 text-body text-muted">
          Last updated {LAST_UPDATED} · Specter is an independent open-source project. This text has not been reviewed
          by a lawyer.
        </p>
        <Markdown blocks={blocks} />
      </article>
    </div>
  );
}

/* ---------------------------------------------------------------- Disclaimer */

const PRINCIPLES = [
  { title: 'Not legal advice', text: 'Specter does not say whether a clause is enforceable or allowed in your country.' },
  { title: 'Not a safety rating', text: 'A quiet page is not proof a site is fine, and a highlight is not proof it is harmful.' },
  { title: 'AI can be wrong', text: 'Check the quoted source. Specter hides claims it cannot match to the text.' },
  { title: 'Records are observations', text: 'A saved consent entry is a note, not proof of what you legally accepted.' },
];

export function DisclaimerPage() {
  return (
    <div className="max-w-[1120px]">
      <PageTitle eyebrow="Disclaimer" title="Specter informs. You decide." />
      <p className="max-w-[900px] text-h4 font-normal leading-relaxed text-muted">
        Specter is informational assistance. It is not legal advice, and it does not replace reading an agreement or
        asking a professional.
      </p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {PRINCIPLES.map((p) => (
          <li key={p.title}>
            <Card className="h-full">
              <h2 className="text-h4 font-semibold text-fg">{p.title}</h2>
              <p className="mt-1 text-body text-muted">{p.text}</p>
            </Card>
          </li>
        ))}
      </ul>
      <h2 className="mt-10 text-caption font-semibold uppercase tracking-[0.14em] text-muted">How to read Specter's labels</h2>
      <Card className="mt-4">
        <dl className="divide-y divide-line">
          {[
            { chip: <Chip variant="high">High impact</Chip>, text: 'Could materially affect you, such as a recurring charge.' },
            { chip: <Chip variant="medium">Medium impact</Chip>, text: 'Worth reviewing before you agree.' },
            { chip: <Chip variant="ok">Source verified</Chip>, text: 'The quoted words were found in the document Specter read.' },
            { chip: <Chip variant="medium">Partial coverage</Chip>, text: 'Only part of the document could be read or checked.' },
            { chip: <Chip>Not stated</Chip>, text: 'The text does not say. Specter does not fill in the gap.' },
            { chip: <Chip>Limited · on-device only</Chip>, text: 'No AI model was used; only on-device rules ran.' },
          ].map((row, i) => (
            <div key={i} className="flex flex-wrap items-center gap-4 py-3">
              <dt className="w-56 shrink-0">{row.chip}</dt>
              <dd className="text-body text-muted">{row.text}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="mt-6 text-body text-muted">For decisions with legal or financial consequences, consult a qualified professional.</p>
    </div>
  );
}

/* ---------------------------------------------------------------- What's new */

function releaseDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function WhatsNewPage() {
  return (
    <div className="max-w-[1120px]">
      <PageTitle eyebrow="What's new" title="Release notes" />
      <div className="space-y-6">
        {RELEASES.map((r, i) => (
          <section
            key={r.version}
            aria-label={`Version ${r.version}`}
            className={`rounded-card border bg-surface p-4 ${i === 0 ? 'border-ghost' : 'border-line'}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-h3 font-semibold text-fg">Version {r.version}</h2>
                {i === 0 ? <Chip variant="ghost">Latest</Chip> : null}
              </div>
              <span className="text-small text-muted">{releaseDate(r.date)}</span>
            </div>
            <p className="mt-2 text-body text-muted">{r.summary}</p>
            <ul className="mt-3 list-disc space-y-2 pl-6 text-body text-muted">
              {r.highlights.map((h) => (
                <li key={h.title}>
                  <strong className="font-semibold text-fg">{h.title}</strong> {h.text}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h3 font-semibold text-fg">Coming later</h2>
            <Chip>Not promised</Chip>
          </div>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-body text-muted">
            {COMING_LATER.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Card>
      </div>
      <p className="mt-6 text-body text-muted">
        Release notes never include your data. Specter does not check for updates by contacting any server of ours.
      </p>
    </div>
  );
}
