import { useEffect, useState, type ReactNode } from 'react';
import { Logo } from '@specter/ui';
import { ArticlePage, DisclaimerPage, HelpHome, LegalPage, WhatsNewPage } from './pages';

type Route =
  | { page: 'help' }
  | { page: 'article'; slug: string }
  | { page: 'terms' }
  | { page: 'privacy' }
  | { page: 'disclaimer' }
  | { page: 'whats-new' };

const NAV: { page: Route['page']; label: string; hash: string }[] = [
  { page: 'help', label: 'Help', hash: '#help' },
  { page: 'terms', label: 'Terms', hash: '#terms' },
  { page: 'privacy', label: 'Privacy', hash: '#privacy' },
  { page: 'disclaimer', label: 'Disclaimer', hash: '#disclaimer' },
  { page: 'whats-new', label: "What's new", hash: '#whats-new' },
];

const TITLES: Record<Route['page'], string> = {
  help: 'Help',
  article: 'Help',
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  disclaimer: 'Disclaimer',
  'whats-new': "What's new",
};

export function routeFromHash(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h.startsWith('article/')) return { page: 'article', slug: decodeURIComponent(h.slice(8)) };
  if (h === 'terms' || h === 'privacy' || h === 'disclaimer' || h === 'whats-new') return { page: h };
  return { page: 'help' };
}

/**
 * Help Center and utility pages (Spec 12, design steering §6F): one tab, hash routes, a top bar with the
 * current page underlined. All content is bundled with the extension.
 */
export default function App() {
  const [route, setRoute] = useState<Route>(() => routeFromHash(location.hash));

  useEffect(() => {
    const onHash = () => {
      // Section anchors on legal pages (#terms is the page; #ai-providers is a heading) keep the page.
      const next = routeFromHash(location.hash);
      const isAnchor = next.page === 'help' && location.hash.length > 1 && location.hash !== '#help';
      if (!isAnchor) {
        setRoute(next);
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    document.title = `Specter · ${TITLES[route.page]}`;
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [route]);

  const active = route.page === 'article' ? 'help' : route.page;

  let body: ReactNode;
  if (route.page === 'article') body = <ArticlePage slug={route.slug} />;
  else if (route.page === 'terms') body = <LegalPage page="terms" />;
  else if (route.page === 'privacy') body = <LegalPage page="privacy" />;
  else if (route.page === 'disclaimer') body = <DisclaimerPage />;
  else if (route.page === 'whats-new') body = <WhatsNewPage />;
  else body = <HelpHome />;

  return (
    <div className="min-h-full bg-bg text-fg">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 sm:px-10">
          <a href="#help" className="py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost" aria-label="Specter Help home">
            <Logo />
          </a>
          <nav aria-label="Specter pages">
            <ul className="flex flex-wrap gap-x-6">
              {NAV.map((n) => (
                <li key={n.page}>
                  <a
                    href={n.hash}
                    aria-current={active === n.page ? 'page' : undefined}
                    className={
                      'inline-flex min-h-[56px] items-center border-b-2 px-1 text-body font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost ' +
                      (active === n.page ? 'border-ghost text-fg' : 'border-transparent text-muted hover:text-fg')
                    }
                  >
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1280px] px-6 py-10 sm:px-10">{body}</main>
    </div>
  );
}
