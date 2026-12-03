import { describe, expect, it } from 'vitest';
import { normalizeDomain } from '../src/ui/ExcludedSites';

describe('adding an excluded site (Settings and Options)', () => {
  it('accepts a host, an address or a www name, and keeps only the host', () => {
    expect(normalizeDomain('example.com')).toBe('example.com');
    expect(normalizeDomain('  https://www.Example.com/terms?x=1 ')).toBe('example.com');
    expect(normalizeDomain('shop.example.co.uk:8080')).toBe('shop.example.co.uk');
  });

  it('rejects text that is not a site name', () => {
    expect(normalizeDomain('')).toBeNull();
    expect(normalizeDomain('localhost')).toBeNull();
    expect(normalizeDomain('not a site')).toBeNull();
  });
});
