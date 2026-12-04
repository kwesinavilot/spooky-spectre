import { BRANDS, type Brand } from './brands';

/**
 * Second-level labels used under country codes (example.co.uk, example.com.gh). Without the public suffix
 * list this is a close approximation: good enough to compare two addresses, not to name an owner.
 */
const SECOND_LEVEL = new Set(['co', 'com', 'net', 'org', 'gov', 'edu', 'ac', 'or', 'ne', 'go', 'gob', 'mil', 'nic']);

/** example.com for login.example.com, example.co.uk for www.example.co.uk. Lower case. */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
  if (labels.length <= 2) return labels.join('.');
  const tld = labels[labels.length - 1]!;
  const second = labels[labels.length - 2]!;
  const take = tld.length === 2 && SECOND_LEVEL.has(second) ? 3 : 2;
  return labels.slice(-take).join('.');
}

/** The first label of a registrable domain: "paypal" for paypal.com. */
export function domainLabel(domain: string): string {
  return domain.split('.')[0] ?? '';
}

function isCountryVariant(domain: string, brand: Brand): boolean {
  if (!brand.ccVariants) return false;
  const parts = domain.split('.');
  const suffix = parts.slice(1);
  const known = new Set(brand.domains.map(domainLabel));
  if (!known.has(parts[0] ?? '')) return false;
  // amazon.de, google.com.gh, dhl.co.uk
  return (suffix.length === 1 && suffix[0]!.length === 2) || (suffix.length === 2 && SECOND_LEVEL.has(suffix[0]!) && suffix[1]!.length === 2);
}

/** True when the domain is one of the brand's own (or a country variant). */
export function ownsDomain(brand: Brand, domain: string): boolean {
  return brand.domains.includes(domain) || isCountryVariant(domain, brand);
}

/** The brand that owns this domain, if any. */
export function brandOwning(domain: string): Brand | null {
  return BRANDS.find((b) => ownsDomain(b, domain)) ?? null;
}

const CONFUSABLE: [RegExp, string][] = [
  [/rn/g, 'm'],
  [/vv/g, 'w'],
  [/0/g, 'o'],
  [/[1i|!]/g, 'l'],
  [/3/g, 'e'],
  [/4/g, 'a'],
  [/5/g, 's'],
  [/7/g, 't'],
  [/8/g, 'b'],
  [/-/g, ''],
];

/** A label with look-alike characters folded together: "paypa1" and "paypal" give the same skeleton. */
export function skeleton(label: string): string {
  return CONFUSABLE.reduce((s, [re, to]) => s.replace(re, to), label.toLowerCase());
}

/** Edit distance, stopping early above `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + cost);
      row.push(v);
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length]!;
}

/** Real services one letter away from a listed brand. */
const NEAR_MISS_ALLOWED = new Set(['paypay.jp', 'paypay.ne.jp']);

/** The brand this domain imitates by one character or by look-alike characters, or null. */
export function lookalikeOf(domain: string): { brand: Brand; brandDomain: string } | null {
  if (brandOwning(domain)) return null;
  if (NEAR_MISS_ALLOWED.has(domain)) return null;
  const label = domainLabel(domain);
  if (label.length < 5) return null;
  for (const brand of BRANDS) {
    for (const own of brand.domains) {
      const target = domainLabel(own);
      if (target.length < 5 || target === label) continue;
      // Look-alike characters from five letters; a one-letter difference only from six, because short
      // names have many real neighbours (apple and ample).
      if (skeleton(label) === skeleton(target) || (target.length >= 6 && editDistance(label, target, 1) === 1)) {
        return { brand, brandDomain: own };
      }
    }
  }
  return null;
}

/** The brand whose name appears in the host name of a domain it does not own, or null. */
export function brandInHost(host: string): { brand: Brand; brandDomain: string } | null {
  const domain = registrableDomain(host);
  if (brandOwning(domain)) return null;
  const parts = host.toLowerCase().split(/[.-]/).filter(Boolean);
  for (const brand of BRANDS) {
    const hit = brand.tokens.some((t) => parts.some((p) => p === t || (t.length >= 6 && p.includes(t))));
    if (hit) return { brand, brandDomain: brand.domains[0]! };
  }
  return null;
}
