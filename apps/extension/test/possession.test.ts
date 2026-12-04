import { describe, expect, it } from 'vitest';
import {
  decideEffect,
  FLASH_MS,
  FLASH_TIMES_MS,
  meetsTrigger,
  shouldPlayTone,
  siteKey,
  TONE_SECONDS,
  withinFlashLimit,
  type FindingForPossession,
} from '../src/possession';

const high: FindingForPossession = { id: 'f1', concern: 'high', verified: true, confidence: 0.9 };
const none = new Set<string>();

describe('trigger conditions', () => {
  it('fires for a verified high finding at 0.85 confidence with a moment of agreement', () => {
    expect(meetsTrigger(high, 'pointer')).toBe(true);
    expect(meetsTrigger(high, 'focus')).toBe(true);
    expect(meetsTrigger(high, 'show')).toBe(true);
  });

  it('needs a moment', () => {
    expect(meetsTrigger(high, null)).toBe(false);
  });

  it('fires on detection only in Possessed mode', () => {
    expect(meetsTrigger(high, 'detected', 'possessed')).toBe(true);
    expect(meetsTrigger(high, 'detected', 'immersive')).toBe(false);
    expect(meetsTrigger(high, 'detected', 'subtle')).toBe(false);
  });

  it('needs High impact, verified evidence and confidence of 0.85 or more, in every mode', () => {
    for (const level of ['possessed', 'immersive'] as const) {
      expect(meetsTrigger({ ...high, concern: 'medium' }, 'show', level)).toBe(false);
      expect(meetsTrigger({ ...high, verified: false }, 'show', level)).toBe(false);
      expect(meetsTrigger({ ...high, confidence: 0.85 }, 'show', level)).toBe(true);
      expect(meetsTrigger({ ...high, confidence: 0.84 }, 'show', level)).toBe(false);
    }
  });
});

describe('decideEffect (no daily caps since 0.18.0)', () => {
  it('returns none when the trigger is not met', () => {
    expect(decideEffect({ ...high, concern: 'low' }, 'show', { shownThisLoad: none })).toBe('none');
  });

  it('possesses every new finding, on any number of sites and pages', () => {
    for (let i = 0; i < 20; i++) {
      expect(decideEffect({ ...high, id: `f${i}` }, 'pointer', { shownThisLoad: none })).toBe('possession');
    }
  });

  it('plays once per finding per page load, then haunts', () => {
    expect(decideEffect(high, 'show', { shownThisLoad: new Set(['f1']) })).toBe('repeat');
  });
});

describe('siteKey', () => {
  it('uses the origin only, never the path or query', () => {
    expect(siteKey('https://streamly.example/signup?plan=1#x')).toBe('https://streamly.example');
  });

  it('returns an empty key for a URL it cannot parse', () => {
    expect(siteKey('not a url')).toBe('');
  });
});

describe('sound', () => {
  it('Immersive plays the soft tone only when turned on', () => {
    expect(shouldPlayTone({ level: 'immersive', reduce: false, soundOn: true })).toBe(true);
    expect(shouldPlayTone({ level: 'immersive', reduce: false, soundOn: false })).toBe(false);
    expect(shouldPlayTone({ level: 'subtle', reduce: false, soundOn: true })).toBe(false);
    expect(shouldPlayTone({ level: 'quiet', reduce: false, soundOn: true })).toBe(false);
  });

  it('Possessed plays its sound unless turned off, and nothing plays under reduced motion', () => {
    expect(shouldPlayTone({ level: 'possessed', reduce: false, soundOn: true })).toBe(true);
    expect(shouldPlayTone({ level: 'possessed', reduce: false, soundOn: false })).toBe(false);
    expect(shouldPlayTone({ level: 'possessed', reduce: true, soundOn: true })).toBe(false);
  });

  it('the soft tone lasts under a second', () => {
    expect(TONE_SECONDS).toBeLessThanOrEqual(1);
  });
});

describe('Possessed flashing', () => {
  it('never exceeds three flashes in any one second (WCAG 2.3.1)', () => {
    expect(withinFlashLimit(FLASH_TIMES_MS)).toBe(true);
    expect(withinFlashLimit([0, 200, 400, 600])).toBe(false);
  });

  it('each flash is brief', () => {
    expect(FLASH_MS).toBeLessThanOrEqual(150);
  });
});
