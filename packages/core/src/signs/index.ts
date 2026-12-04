import type { PageSign } from '../schema';
import { visibleText } from '../dom/text';
import { BRANDS, type Brand } from './brands';
import { brandInHost, brandOwning, lookalikeOf, ownsDomain, registrableDomain } from './domain';

export { BRANDS, type Brand } from './brands';
export { brandInHost, brandOwning, editDistance, lookalikeOf, ownsDomain, registrableDomain, skeleton } from './domain';

/**
 * Signs worth checking (Spec 14). Rules only, on the device, run with detection. Each sign says what was
 * seen; none says what a site is. Sensitive fields are found by their type and autocomplete attributes only;
 * their values are never read. Page text is read only from headings, the title, image alt text, link text and
 * the visible text of forms outside their labels and controls, the same reach as agreement detection.
 */

export const MAX_SIGNS = 8;

const PASSWORD = 'input[type="password"], [autocomplete="current-password"], [autocomplete="new-password"]';
const CARD = '[autocomplete="cc-number"], [autocomplete="cc-csc"], input[type="card"]';

const SECRET_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\b(?:seed|recovery|secret|mnemonic|backup) phrase\b/i, label: 'recovery phrase' },
  { re: /\b(?:12|24)[- ]word (?:phrase|seed|key)/i, label: 'recovery phrase' },
  { re: /\bprivate key\b/i, label: 'private key' },
  { re: /\b(?:atm|card|momo|mobile money|wallet) pin\b/i, label: 'PIN' },
];

const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$|\.(local|test|localhost)$/i;

type FieldKind = 'password' | 'card';

function sensitiveField(root: ParentNode): FieldKind | null {
  if (root.querySelector(PASSWORD)) return 'password';
  if (root.querySelector(CARD)) return 'card';
  return null;
}

const DOMAIN_TEXT = /^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)(?:[/?#]\S*)?$/i;

function brandNamed(text: string): Brand | null {
  for (const brand of BRANDS) {
    const name = brand.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const named = new RegExp(`(^|[^\\w])${name}([^\\w]|$)`, 'i');
    // "Sign in with Google" is a different site offering that brand's sign-in, not the brand itself.
    const via = new RegExp(`\\b(with|via|using|through)\\s+${name}\\b`, 'i');
    if (named.test(text) && !via.test(text)) return brand;
  }
  return null;
}

function pushUnique(out: PageSign[], sign: PageSign): void {
  if (!out.some((s) => s.kind === sign.kind && s.target === sign.target && s.brand === sign.brand)) out.push(sign);
}

/**
 * The signs on one page. `elements` is the detection walk (open shadow roots and same-origin frames, without
 * sensitive fields). Returns at most MAX_SIGNS, strong ones first.
 */
export function detectSigns(doc: Document, elements: Element[], pageUrl: string): PageSign[] {
  let url: URL;
  try {
    url = new URL(pageUrl);
  } catch {
    return [];
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return [];
  const host = url.hostname.toLowerCase();
  if (LOCAL_HOST.test(host)) return [];
  const domain = registrableDomain(host);
  const owner = brandOwning(domain);
  const out: PageSign[] = [];

  const forms = elements.filter((el) => el.localName === 'form');
  const field: FieldKind | null =
    forms.map(sensitiveField).find((f) => f !== null) ?? sensitiveField(doc) ?? null;

  // The address itself.
  if (!owner) {
    const look = lookalikeOf(domain);
    if (look) {
      pushUnique(out, {
        kind: 'lookalike_domain',
        strength: field ? 'strong' : 'moderate',
        domain,
        brand: look.brand.name,
        brandDomain: look.brandDomain,
        ...(field ? { field } : {}),
      });
    } else {
      const inHost = brandInHost(host);
      if (inHost) {
        pushUnique(out, {
          kind: 'brand_in_domain',
          strength: field ? 'strong' : 'moderate',
          domain,
          brand: inHost.brand.name,
          brandDomain: inHost.brandDomain,
          target: host.slice(0, 253),
          ...(field ? { field } : {}),
        });
      }
    }
  }
  if (host.split('.').some((l) => l.startsWith('xn--'))) {
    pushUnique(out, { kind: 'punycode_domain', strength: 'moderate', domain, target: host.slice(0, 253) });
  }

  // A brand name shown on a page that asks for a password or card, on an address the brand does not own.
  if (field && !owner && !out.some((s) => s.brand)) {
    const shown = [
      doc.title,
      ...elements.filter((el) => el.localName === 'h1').slice(0, 3).map((el) => visibleText(el, 200)),
      ...elements
        .filter((el) => el.localName === 'img')
        .slice(0, 20)
        .map((el) => el.getAttribute('alt') ?? ''),
    ]
      .filter(Boolean)
      .join(' \n ');
    const brand = brandNamed(shown);
    if (brand && !ownsDomain(brand, domain)) {
      pushUnique(out, {
        kind: 'brand_mismatch_login',
        strength: 'strong',
        domain,
        brand: brand.name,
        brandDomain: brand.domains[0]!,
        field,
      });
    }
  }

  // Sign-in or card details over an unencrypted connection, or sent to another site.
  if (field && url.protocol === 'http:') {
    pushUnique(out, { kind: 'insecure_login', strength: 'strong', domain, field });
  }
  for (const form of forms) {
    const f = sensitiveField(form);
    if (!f) continue;
    const action = form.getAttribute('action')?.trim();
    if (!action || /^(javascript:|#)/i.test(action)) continue;
    let to: URL;
    try {
      to = new URL(action, url);
    } catch {
      continue;
    }
    if (url.protocol === 'https:' && to.protocol === 'http:') {
      pushUnique(out, { kind: 'insecure_login', strength: 'strong', domain, field: f, target: to.hostname.slice(0, 253) });
      continue;
    }
    const toDomain = registrableDomain(to.hostname);
    if (toDomain && toDomain !== domain) {
      // Sign-in that hands over to the brand that owns this site is ordinary (shop.example to example).
      const sameOwner = owner !== null && ownsDomain(owner, toDomain);
      if (!sameOwner) {
        pushUnique(out, { kind: 'form_posts_elsewhere', strength: 'moderate', domain, field: f, target: toDomain });
      }
    }
  }

  // Requests for a wallet recovery phrase, a private key or a card or mobile-money PIN, next to a field.
  const asked = [
    ...forms.slice(0, 10).map((form) => visibleText(form, 3000, { skipLabels: true })),
    ...elements
      .filter((el) => el.localName === 'h1' || el.localName === 'h2')
      .slice(0, 6)
      .map((el) => visibleText(el, 300)),
  ].join(' \n ');
  const hasInput = elements.some((el) => el.localName === 'input' || el.localName === 'textarea') || field !== null;
  if (hasInput) {
    for (const p of SECRET_PATTERNS) {
      const m = p.re.exec(asked);
      if (!m) continue;
      const start = Math.max(0, m.index - 30);
      const quote = asked.slice(start, m.index + m[0].length + 30).replace(/\s+/g, ' ').trim().slice(0, 120);
      pushUnique(out, { kind: 'secret_request', strength: 'strong', domain, field: 'secret', quote, target: p.label });
      break;
    }
  }

  // Links whose text is an address that differs from where they go.
  let mismatches = 0;
  for (const a of elements) {
    if (mismatches >= 2) break;
    if (a.localName !== 'a') continue;
    const href = a.getAttribute('href');
    if (!href) continue;
    const text = visibleText(a, 120);
    const m = DOMAIN_TEXT.exec(text);
    if (!m) continue;
    const named = registrableDomain(m[1]!);
    let to: URL;
    try {
      to = new URL(href, url);
    } catch {
      continue;
    }
    if (to.protocol !== 'http:' && to.protocol !== 'https:') continue;
    const toDomain = registrableDomain(to.hostname);
    if (!toDomain || toDomain === named) continue;
    const brand = brandOwning(named);
    if (brand && ownsDomain(brand, toDomain)) continue;
    pushUnique(out, { kind: 'link_text_mismatch', strength: 'moderate', domain, quote: text.slice(0, 120), target: toDomain });
    mismatches += 1;
  }

  return out.sort((a, b) => (a.strength === b.strength ? 0 : a.strength === 'strong' ? -1 : 1)).slice(0, MAX_SIGNS);
}

/** True when a sign should light the toolbar dot. */
export function hasStrongSign(signs: readonly PageSign[] | undefined): boolean {
  return (signs ?? []).some((s) => s.strength === 'strong');
}

const FIELD_WORD: Record<NonNullable<PageSign['field']>, string> = {
  password: 'a password',
  card: 'card details',
  secret: 'a secret',
};

/**
 * Plain wording for one sign: what was seen, then what to check. Never a verdict on the site (Spec 14 R2).
 */
export function signCopy(sign: PageSign): { title: string; detail: string } {
  const asks = sign.field && sign.field !== 'secret' ? ` It asks for ${FIELD_WORD[sign.field]}.` : '';
  switch (sign.kind) {
    case 'lookalike_domain':
      return {
        title: `The address looks like ${sign.brandDomain}`,
        detail: `This page is on ${sign.domain}, which differs from ${sign.brandDomain} by a character or two.${asks}`,
      };
    case 'brand_in_domain':
      return {
        title: `The address uses the ${sign.brand} name`,
        detail: `This page is on ${sign.domain}, which is not one of ${sign.brand}'s addresses such as ${sign.brandDomain}.${asks}`,
      };
    case 'brand_mismatch_login':
      return {
        title: `This page shows the ${sign.brand} name and asks for ${FIELD_WORD[sign.field ?? 'password']}`,
        detail: `The address is ${sign.domain}, which is not one of ${sign.brand}'s addresses such as ${sign.brandDomain}.`,
      };
    case 'punycode_domain':
      return {
        title: 'The address uses international characters',
        detail: `${sign.target ?? sign.domain} is written with characters that can look like ordinary letters.`,
      };
    case 'insecure_login':
      return sign.target
        ? {
            title: `This form sends ${FIELD_WORD[sign.field ?? 'password']} without encryption`,
            detail: `It sends to http://${sign.target}, so what you type is not encrypted on the way.`,
          }
        : {
            title: `This page asks for ${FIELD_WORD[sign.field ?? 'password']} without a secure connection`,
            detail: 'The address starts with http://, so what you type is not encrypted on the way.',
          };
    case 'form_posts_elsewhere':
      return {
        title: 'This form sends what you type to another site',
        detail: `The form on ${sign.domain} sends ${FIELD_WORD[sign.field ?? 'password']} to ${sign.target}.`,
      };
    case 'secret_request':
      return {
        title: `This page asks for a ${sign.target ?? 'secret'}`,
        detail:
          sign.target === 'PIN'
            ? 'A PIN lets someone use your card or mobile money. Banks and networks seldom ask for it on a web page.'
            : 'A recovery phrase or private key gives full control of a wallet to whoever has it.',
      };
    case 'link_text_mismatch':
      return {
        title: 'A link names one site but goes to another',
        detail: `"${sign.quote}" goes to ${sign.target}.`,
      };
  }
}

/**
 * Words that pass judgement on a site. Sign wording never uses them, and AI points that do are dropped
 * (Spec 14 R2, design steering §11).
 */
export const VERDICT_WORDS =
  /\b(scam\w*|fraud\w*|fake|phish\w*|legit\w*|safe|unsafe|dangerous|malicious|illegal|unlawful|trustworthy|untrustworthy|criminal\w*|hacker\w*)\b/i;

/** The line under every list of signs. */
export const SIGNS_CAPTION =
  "Signs, not a verdict. Specter can't tell who runs a site. If you're unsure, type the company's address yourself.";

/** Text for the AI, one line per sign, with its id (`sign:1`, ...). */
export function signPassages(signs: readonly PageSign[]): { id: string; heading: string; text: string }[] {
  return signs.map((s, i) => {
    const c = signCopy(s);
    return { id: `sign:${i + 1}`, heading: c.title, text: c.detail };
  });
}
