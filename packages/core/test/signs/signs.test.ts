import { describe, expect, it } from 'vitest';
import {
  detectPage,
  editDistance,
  hasStrongSign,
  lookalikeOf,
  registrableDomain,
  signCopy,
  skeleton,
  VERDICT_WORDS,
  type PageSign,
} from '../../src';
import { parse } from '../helpers';

function signsOf(html: string, url: string): PageSign[] {
  const outcome = detectPage(parse(html), url);
  if (outcome.excluded) throw new Error('unexpectedly excluded');
  return outcome.result.pageSigns ?? [];
}

const LOGIN = '<form action="/session"><input type="email" name="email"><input type="password" name="pw"><button>Sign in</button></form>';

describe('addresses (Spec 14)', () => {
  it('finds the registrable part of a host', () => {
    expect(registrableDomain('login.paypal.com')).toBe('paypal.com');
    expect(registrableDomain('www.shop.example.co.uk')).toBe('example.co.uk');
    expect(registrableDomain('mtn.com.gh')).toBe('mtn.com.gh');
  });

  it('folds look-alike characters and measures one-letter differences', () => {
    expect(skeleton('paypa1')).toBe(skeleton('paypal'));
    expect(skeleton('rnicrosoft')).toBe(skeleton('microsoft'));
    expect(editDistance('netflix', 'netfilx', 2)).toBe(2);
    expect(editDistance('amazon', 'amazom', 1)).toBe(1);
  });

  it('names the brand a look-alike imitates, and never the brand itself or a short real neighbour', () => {
    expect(lookalikeOf('paypa1.com')?.brandDomain).toBe('paypal.com');
    expect(lookalikeOf('arnazon.com')?.brand.name).toBe('Amazon');
    expect(lookalikeOf('paypal.com')).toBeNull();
    expect(lookalikeOf('amazon.de')).toBeNull();
    expect(lookalikeOf('ample.com')).toBeNull();
    expect(lookalikeOf('paypay.jp')).toBeNull();
  });
});

describe('signs on a page', () => {
  it('is silent on a brand’s own sign-in page and on an ordinary page', () => {
    expect(signsOf(`<title>PayPal: Log in</title>${LOGIN}`, 'https://www.paypal.com/signin')).toEqual([]);
    expect(signsOf('<title>Recipes</title><h1>Soup</h1>', 'https://soup-recipes.org/')).toEqual([]);
    expect(signsOf(`<title>Log in</title>${LOGIN}`, 'https://shop-example.com/login')).toEqual([]);
  });

  it('marks a look-alike address with a password field as strong', () => {
    const signs = signsOf(`<title>Log in</title>${LOGIN}`, 'https://paypa1.com/signin');
    expect(signs[0]).toMatchObject({ kind: 'lookalike_domain', strength: 'strong', brand: 'PayPal', field: 'password' });
    expect(hasStrongSign(signs)).toBe(true);
  });

  it('keeps a look-alike address without a sensitive field moderate', () => {
    const signs = signsOf('<title>Welcome</title><h1>Hello</h1>', 'https://paypa1.com/');
    expect(signs[0]).toMatchObject({ kind: 'lookalike_domain', strength: 'moderate' });
    expect(hasStrongSign(signs)).toBe(false);
  });

  it('notices a brand name inside another address', () => {
    const signs = signsOf(`<title>Verify</title>${LOGIN}`, 'https://paypal.com.account-verify.net/');
    expect(signs[0]).toMatchObject({ kind: 'brand_in_domain', brand: 'PayPal', domain: 'account-verify.net', strength: 'strong' });
  });

  it('notices a brand shown on a sign-in page it does not own, but not "Sign in with Google"', () => {
    expect(signsOf(`<title>Microsoft account</title>${LOGIN}`, 'https://secure-portal.net/')[0]).toMatchObject({
      kind: 'brand_mismatch_login',
      brand: 'Microsoft',
    });
    expect(signsOf(`<title>Sign in with Google</title>${LOGIN}`, 'https://shop-example.com/')).toEqual([]);
  });

  it('notices a password asked for over http, and a form that sends elsewhere', () => {
    expect(signsOf(LOGIN, 'http://shop-example.com/login').map((s) => s.kind)).toContain('insecure_login');
    const away = signsOf(
      '<form action="https://collector.example-mail.org/p"><input type="password"><button>Go</button></form>',
      'https://shop-example.com/login',
    );
    expect(away[0]).toMatchObject({ kind: 'form_posts_elsewhere', target: 'example-mail.org' });
  });

  it('notices a request for a recovery phrase or a mobile-money PIN, with a short quote', () => {
    const signs = signsOf(
      '<form><p>Enter your 12-word recovery phrase to restore access</p><textarea name="x"></textarea><button>Restore</button></form>',
      'https://wallet-restore.app/',
    );
    expect(signs[0]).toMatchObject({ kind: 'secret_request', strength: 'strong', target: 'recovery phrase' });
    expect(signs[0]!.quote).toContain('recovery phrase');
    expect(signsOf('<form><p>Confirm your MoMo PIN</p><input name="p"><button>OK</button></form>', 'https://momo-bonus.site/')[0]).toMatchObject({
      target: 'PIN',
    });
  });

  it('notices a link whose text is one address and whose target is another', () => {
    const signs = signsOf('<p><a href="https://track-parcel.info/x">www.dhl.com</a></p>', 'https://news-today.org/');
    expect(signs[0]).toMatchObject({ kind: 'link_text_mismatch', target: 'track-parcel.info', quote: 'www.dhl.com' });
    expect(signsOf('<p><a href="https://www.paypal.com/x">paypal.com</a></p>', 'https://news-today.org/')).toEqual([]);
  });

  it('skips excluded sites and local addresses entirely', () => {
    expect(detectPage(parse(LOGIN), 'https://www.chase.com/login').excluded).toBe(true);
    expect(signsOf(LOGIN, 'http://localhost:3000/login')).toEqual([]);
  });
});

describe('wording', () => {
  it('states what was seen and never gives a verdict', () => {
    const samples: PageSign[] = [
      { kind: 'lookalike_domain', strength: 'strong', domain: 'paypa1.com', brand: 'PayPal', brandDomain: 'paypal.com', field: 'password' },
      { kind: 'brand_in_domain', strength: 'moderate', domain: 'x.net', brand: 'PayPal', brandDomain: 'paypal.com' },
      { kind: 'brand_mismatch_login', strength: 'strong', domain: 'x.net', brand: 'Microsoft', brandDomain: 'microsoft.com', field: 'password' },
      { kind: 'punycode_domain', strength: 'moderate', domain: 'xn--pple-43d.com' },
      { kind: 'insecure_login', strength: 'strong', domain: 'x.com', field: 'card' },
      { kind: 'form_posts_elsewhere', strength: 'moderate', domain: 'x.com', field: 'password', target: 'y.org' },
      { kind: 'secret_request', strength: 'strong', domain: 'x.com', field: 'secret', target: 'PIN' },
      { kind: 'link_text_mismatch', strength: 'moderate', domain: 'x.com', quote: 'dhl.com', target: 'y.info' },
    ];
    for (const s of samples) {
      const { title, detail } = signCopy(s);
      expect(title.length).toBeGreaterThan(0);
      expect(`${title} ${detail}`).not.toMatch(VERDICT_WORDS);
    }
  });
});
