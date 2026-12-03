import { useEffect, useId, useState } from 'react';
import { DEFAULT_EXCLUDED_DOMAINS } from '@specter/core';
import { Button, Chip } from '@specter/ui';
import { getPrefs, onPrefsChanged, setPrefs } from '../prefs';

/** Accepts "example.com", "www.example.com/terms" or "https://example.com". Returns the bare host, or null. */
export function normalizeDomain(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .split(/[/?#]/)[0]!
    .split(':')[0]!
    .replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null;
}

const BUILT_IN: string[] = [...DEFAULT_EXCLUDED_DOMAINS];

/**
 * The excluded sites editor, shared by the side panel Settings and Options so both show the same list:
 * the built-in sites, which cannot be removed, and the ones the user added. Reads and writes the
 * chrome.storage preferences the content script and background read, and follows changes made elsewhere.
 */
export function ExcludedSites({ headingLevel = 3 }: { headingLevel?: 3 | 4 }) {
  const ids = useId();
  const [excluded, setExcluded] = useState<string[] | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getPrefs().then((p) => setExcluded(p.excludedDomains));
    return onPrefsChanged((p) => setExcluded(p.excludedDomains));
  }, []);

  if (!excluded) return <p className="text-small text-muted">Loading excluded sites.</p>;

  // Built-in exclusions always stay in the list, even if the stored list was edited elsewhere.
  const userDomains = excluded.filter((d) => !BUILT_IN.includes(d));
  const save = async (domains: string[]) => {
    const next = await setPrefs({ excludedDomains: [...BUILT_IN, ...domains] });
    setExcluded(next.excludedDomains);
  };

  const add = async () => {
    const d = normalizeDomain(draft);
    if (!d) {
      setError('Enter a site name such as example.com.');
      return;
    }
    if (excluded.includes(d)) {
      setError(`${d} is already excluded.`);
      return;
    }
    await save([...userDomains, d]);
    setDraft('');
    setError(null);
  };

  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  const Sub = headingLevel === 3 ? 'h4' : 'h5';

  return (
    <div>
      <Heading className="mb-2 text-h4 font-semibold">Excluded sites</Heading>
      <p className="text-small text-muted">Specter never reads these sites, including their subdomains.</p>

      <Sub className="mt-3 text-small font-semibold text-fg">Added by you</Sub>
      {userDomains.length === 0 ? (
        <p className="mt-1 text-small text-muted">No sites added.</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {userDomains.map((d) => (
            <li key={d} className="flex items-center justify-between gap-2">
              <span className="font-mono text-small text-fg">{d}</span>
              <button
                type="button"
                aria-label={`Remove ${d} from excluded sites`}
                onClick={() => void save(userDomains.filter((x) => x !== d))}
                className="min-h-[44px] min-w-[44px] rounded-control border border-line px-3 text-small text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="mt-3 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          void add();
        }}
      >
        <label htmlFor={`${ids}-domain`} className="block text-small font-semibold text-fg">
          Add a site to exclude
        </label>
        <div className="flex gap-2">
          <input
            id={`${ids}-domain`}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            placeholder="example.com"
            autoComplete="off"
            aria-invalid={error !== null}
            aria-describedby={error ? `${ids}-error` : undefined}
            className="min-h-[44px] min-w-0 flex-1 rounded-control border border-line bg-inset px-3 font-mono text-small text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ghost"
          />
          <Button variant="secondary" type="submit">
            Add
          </Button>
        </div>
        {error ? (
          <p id={`${ids}-error`} role="alert" className="text-caption text-high-text">
            {error}
          </p>
        ) : null}
      </form>

      <Sub className="mt-4 text-small font-semibold text-fg">Built in</Sub>
      <ul className="mt-1 space-y-1">
        {BUILT_IN.map((d) => (
          <li key={d} className="flex items-center justify-between gap-2">
            <span className="font-mono text-small text-muted">{d}</span>
            <Chip>Built in</Chip>
          </li>
        ))}
      </ul>
    </div>
  );
}
