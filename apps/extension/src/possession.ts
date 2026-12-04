/**
 * Possession rules (Spec 6 tasks 10 and 11, Spec 15; design steering 5.3). Pure functions, no DOM and no
 * storage, so the trigger conditions can be tested directly.
 *
 * Possession fires when the finding is High impact, its quote is verified, its confidence is at least 0.85,
 * and a moment happens: the pointer near the agreement button, focus on it, "Show on page", or, in
 * Possessed mode only, the moment the finding is detected. Since 0.18.0 there are no daily caps: a genuine
 * high-impact clause always gets the full effect. The one limit is once per finding per page load, so the
 * effect does not replay every time the pointer moves near the button. A repeat moment haunts the marker.
 */

import { POSSESSION_CONFIDENCE } from '@specter/core';
import type { EffectLevel } from '@specter/core/schema';

/**
 * How the user came to the clause: pointer near the button, focus on it, "Show on page", or (Possessed
 * mode) the clause was just found.
 */
export type Moment = 'pointer' | 'focus' | 'show' | 'detected';

/** The pointer zone around a detected control, in CSS pixels (design steering 5.3). */
export const POINTER_ZONE_PX = 120;

export interface FindingForPossession {
  id: string;
  concern: 'low' | 'medium' | 'high';
  verified: boolean;
  confidence: number;
}

export type Decision =
  /** Possession fires now. */
  | 'possession'
  /** Already possessed on this page load: haunt the marker instead. */
  | 'repeat'
  /** The trigger was not met: the finding keeps its base effect. */
  | 'none';

/** The trigger conditions, apart from the once-per-page-load rule. */
export function meetsTrigger(f: FindingForPossession, moment: Moment | null, level: EffectLevel = 'subtle'): boolean {
  if (moment === null) return false;
  // Firing on detection, with no action from the user, is for Possessed mode only.
  if (moment === 'detected' && level !== 'possessed') return false;
  return f.concern === 'high' && f.verified === true && f.confidence >= POSSESSION_CONFIDENCE;
}

/** Decides the effect for one moment. `shownThisLoad` holds the findings already possessed on this page load. */
export function decideEffect(
  f: FindingForPossession,
  moment: Moment | null,
  ctx: { shownThisLoad: ReadonlySet<string>; level?: EffectLevel },
): Decision {
  if (!meetsTrigger(f, moment, ctx.level)) return 'none';
  return ctx.shownThisLoad.has(f.id) ? 'repeat' : 'possession';
}

/** The Possession tone: one soft chord, under a second (design steering 5.3, "Sound"). */
export const TONE_SECONDS = 0.9;

/**
 * Whether Possession plays sound. Possessed plays its own sound unless the user turned it off; Immersive
 * plays the soft tone only when the user turned sound on. Never under reduced motion (the Quiet look).
 */
export function shouldPlayTone(opts: { level: EffectLevel; reduce: boolean; soundOn: boolean }): boolean {
  if (opts.reduce) return false;
  if (opts.level === 'possessed') return opts.soundOn;
  return opts.soundOn && opts.level === 'immersive';
}

/**
 * Possessed mode's flash pattern (Spec 15): bursts of up to three flashes at 400 ms intervals, so never more
 * than three flashes in any one second, the WCAG 2.3.1 general flash threshold. Pure white light, never
 * saturated red, so the red-flash threshold does not apply. Times are milliseconds from the start.
 */
export const FLASH_TIMES_MS = [0, 400, 800, 2600, 3000];
export const FLASH_MS = 110;

/** True when no one-second window holds more than three flash starts. Used by the tests. */
export function withinFlashLimit(times: readonly number[], perSecond = 3): boolean {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted.every((t, i) => sorted.filter((u, j) => j >= i && u - t < 1000).length <= perSecond);
}

/** Site key: origin and host, e.g. "https://streamly.example". Returns "" for odd URLs. */
export function siteKey(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}
