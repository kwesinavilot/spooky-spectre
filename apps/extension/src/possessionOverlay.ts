/**
 * Possession on the page (Spec 6 tasks 12 to 14; design steering 5.3). Watches for a moment of agreement:
 * the pointer within 120 px of a detected action control (Accept, Start trial, Submit), focus on one, or
 * "Show on page" for a finding. Asks the rules module (`possession.ts`) whether Possession fires, and if it
 * does, draws a callout beside the control. Specter never prevents the click and never delays the site.
 */
import type { EffectLevel } from '@specter/core/schema';
import type { MarkItem } from './messaging';
import { decideEffect, POINTER_ZONE_PX, shouldPlayTone, TONE_SECONDS, type Moment } from './possession';
import {
  animationsOn,
  hasMark,
  hauntMarker,
  markerRect,
  openPopover,
  overlayLayer,
  pushEscape,
  revealMark,
} from './pageHighlight';
import { startPossessed, typeOut } from './possessedEffects';

const CALLOUT_WIDTH = 320;
const CALLOUT_HOLD_MS = 8000;
/** Possessed holds a little longer, so the whole scene plays out. Esc ends it at any time. */
const POSSESSED_HOLD_MS = 10000;
const CONTROL_SELECTOR = 'button, a, input[type=submit], input[type=button], [role=button]';
const GHOST_SVG =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M5 21V11a7 7 0 0 1 14 0v10l-2.33-1.6L14.33 21 12 19.4 9.67 21 7.33 19.4Z"/>' +
  '<circle cx="9.5" cy="11" r="0.6" fill="currentColor"/><circle cx="14.5" cy="11" r="0.6" fill="currentColor"/></svg>';

type Level = EffectLevel;

/** Possessed mode's parts, each of which the user can turn off. */
export interface PossessedParts {
  sound: boolean;
  whisper: boolean;
  flashes: boolean;
}

interface State {
  items: MarkItem[];
  controls: { label: string }[];
  level: Level;
  reduce: boolean;
  /** The user's "Sound during Possession" setting (Immersive). Off by default. */
  sound?: boolean;
  possessed?: PossessedParts;
}

const NO_PARTS: PossessedParts = { sound: false, whisper: false, flashes: false };

let state: State = { items: [], controls: [], level: 'subtle', reduce: false, sound: false, possessed: NO_PARTS };
/** Findings already possessed on this page load. Resets on reload. */
const shownThisLoad = new Set<string>();
/** Possessed fires on arrival once per page load, however many findings come in. */
let arrived = false;
let callout: { key: string; close: () => void } | null = null;
let pointer: { x: number; y: number } | null = null;
let bound = false;
let frame = 0;

/** Updates the effect level and sound without changing the findings, for when the user changes a setting. */
export function setPossessionLevel(
  level: Level,
  reduce: boolean,
  sound = state.sound ?? false,
  possessed: PossessedParts = state.possessed ?? NO_PARTS,
): void {
  state = { ...state, level, reduce, sound, possessed };
}

/**
 * Possessed mode: the moment a verified, high-impact clause is found on this page, without waiting for the
 * user to reach the button. Once per page load. The callout goes beside the agreement button when the page
 * has one, otherwise beside the clause, which is scrolled into view.
 */
export function arrive(): void {
  if (arrived || state.level !== 'possessed' || state.reduce) return;
  const item = state.items
    .filter((i) => i.concern === 'high' && i.verified && hasMark(i.id))
    .sort((a, b) => b.confidence - a.confidence)[0];
  if (!item) return;
  arrived = true;
  const control = controlElements()[0];
  if (control) {
    void moment(`arrive:${item.id}`, () => control.getBoundingClientRect(), 'detected', item.id);
    return;
  }
  revealMark(item.id);
  // After the scroll settles, so the callout sits beside the clause.
  window.setTimeout(() => void moment(`arrive:${item.id}`, () => markerRect(item.id), 'detected', item.id), 450);
}

/**
 * One soft, low chord that fades in and out within TONE_SECONDS. Uses Web Audio, so nothing is fetched.
 * If the browser has not allowed sound on this page yet, the context stays suspended and nothing plays:
 * Specter never works around the autoplay rules. Returns a function that stops it at once (Esc, Dismiss).
 */
function playTone(): () => void {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return () => {};
  let ctx: AudioContext;
  try {
    ctx = new Ctx();
  } catch {
    return () => {};
  }
  const stop = () => {
    void ctx.close().catch(() => {});
  };
  if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.06, now + 0.15);
  gain.gain.linearRampToValueAtTime(0, now + TONE_SECONDS);
  gain.connect(ctx.destination);
  // A minor third, low and soft: eerie without being an alarm.
  for (const freq of [196, 233.08]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + TONE_SECONDS);
  }
  const timer = window.setTimeout(stop, TONE_SECONDS * 1000 + 100);
  return () => {
    window.clearTimeout(timer);
    stop();
  };
}

/** Sets what the page knows about this analysis. Call after the markers are drawn. */
export function configure(next: State): void {
  state = next;
  bind();
}

/** Removes the listeners and any open callout. */
export function dispose(): void {
  closeCallout();
  if (bound) {
    window.removeEventListener('pointermove', onPointer);
    document.removeEventListener('focusin', onFocusIn, true);
    bound = false;
  }
  state = { items: [], controls: [], level: state.level, reduce: state.reduce, sound: state.sound, possessed: state.possessed };
}

function bind(): void {
  if (bound) return;
  bound = true;
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('focusin', onFocusIn, true);
}

/** Visible page elements whose text matches one of the detected action controls. */
export function controlElements(): HTMLElement[] {
  const labels = state.controls.map((c) => c.label.trim().toLowerCase()).filter(Boolean);
  if (labels.length === 0) return [];
  const out: HTMLElement[] = [];
  for (const node of Array.from(document.querySelectorAll<HTMLElement>(CONTROL_SELECTOR))) {
    const rect = node.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const text = (
      node.textContent ||
      (node as HTMLInputElement).value ||
      node.getAttribute('aria-label') ||
      ''
    )
      .trim()
      .toLowerCase();
    if (text && labels.some((l) => text === l || text.includes(l))) out.push(node);
  }
  return out;
}

function distanceToRect(x: number, y: number, r: DOMRect): number {
  const dx = Math.max(r.left - x, 0, x - r.right);
  const dy = Math.max(r.top - y, 0, y - r.bottom);
  return Math.hypot(dx, dy);
}

function onPointer(e: PointerEvent): void {
  pointer = { x: e.clientX, y: e.clientY };
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    if (!pointer) return;
    for (const el of controlElements()) {
      if (distanceToRect(pointer.x, pointer.y, el.getBoundingClientRect()) <= POINTER_ZONE_PX) {
        void moment(`control:${el.textContent?.trim() ?? ''}`, () => el.getBoundingClientRect(), 'pointer');
        break;
      }
    }
  });
}

function onFocusIn(e: FocusEvent): void {
  const target = e.target as HTMLElement | null;
  if (!target || !controlElements().includes(target)) return;
  void moment(`control:${target.textContent?.trim() ?? ''}`, () => target.getBoundingClientRect(), 'focus');
}

/** "Show on page" for one finding: the moment is the finding itself. */
export function momentForFinding(id: string, markerRect: () => DOMRect | null): void {
  void moment(`finding:${id}`, markerRect, 'show', id);
}

/**
 * One moment. Picks the strongest High, verified finding that has a marker, asks the rules module, and
 * draws the callout, or haunts the marker when this finding was already possessed on this page load.
 */
async function moment(key: string, anchor: () => DOMRect | null, m: Moment, onlyId?: string): Promise<void> {
  if (callout && callout.key === key) return;
  const candidates = state.items
    .filter((i) => i.concern === 'high' && i.verified && hasMark(i.id) && (!onlyId || i.id === onlyId))
    .sort((a, b) => b.confidence - a.confidence);
  const item = candidates[0];
  if (!item) return;

  const decision = decideEffect(
    { id: item.id, concern: item.concern, verified: item.verified, confidence: item.confidence },
    m,
    { shownThisLoad, level: state.level },
  );
  if (decision === 'none') return;
  if (decision === 'repeat') {
    hauntMarker(item.id);
    return;
  }
  shownThisLoad.add(item.id);
  openCallout(key, anchor, item);
}

function closeCallout(): void {
  callout?.close();
}

function positionCallout(box: HTMLElement, rect: DOMRect): void {
  const width = CALLOUT_WIDTH;
  const height = box.offsetHeight || 150;
  let left: number;
  let top: number;
  if (window.innerWidth - rect.right >= width + 16) {
    left = rect.right + 8;
    top = rect.top;
  } else if (rect.left >= width + 16) {
    left = rect.left - width - 8;
    top = rect.top;
  } else {
    // No room at the side: below the control, never over it.
    left = rect.left;
    top = rect.bottom + 8;
  }
  left = Math.min(Math.max(8, left), window.innerWidth - width - 8);
  top = Math.min(Math.max(8, top), window.innerHeight - height - 8);
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
}

function openCallout(key: string, anchor: () => DOMRect | null, item: MarkItem): void {
  const lay = overlayLayer();
  if (!lay) return;
  closeCallout();

  const box = document.createElement('div');
  box.className = 'callout';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Specter: before you press this');

  const possessed = state.level === 'possessed' && !state.reduce && animationsOn();
  if (possessed) box.classList.add('possessed');
  const text = document.createElement('p');
  text.className = 'sentence';
  const section = item.section ? ` (${item.section})` : '';
  const message = `Before you press this: ${item.card.title}${section}`;
  text.textContent = message;
  box.setAttribute('aria-description', message);

  const row = document.createElement('div');
  row.className = 'row';
  const why = document.createElement('button');
  why.type = 'button';
  why.className = 'btn primary';
  why.textContent = 'Why am I seeing this?';
  why.addEventListener('click', () => {
    closeCallout();
    openPopover(item.id);
  });
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'btn';
  dismiss.textContent = 'Dismiss';
  dismiss.addEventListener('click', () => closeCallout());
  row.append(why, dismiss);
  box.append(text, row);
  lay.append(box);

  const rect = anchor();
  if (rect) positionCallout(box, rect);

  // Possessed: the full scene (src/possessedEffects.ts). It ends with the callout.
  let stopPossessed = () => {};
  let stopTyping = () => {};
  if (possessed) {
    const parts = state.possessed ?? NO_PARTS;
    stopPossessed = startPossessed({
      layer: lay,
      findingId: item.id,
      anchor,
      callout: box,
      words: `Before you press this. ${item.card.title}. ${item.card.sentence}`,
      flashes: parts.flashes,
      sound: shouldPlayTone({ level: state.level, reduce: state.reduce, soundOn: parts.sound }),
      whisper: parts.whisper,
    });
    stopTyping = typeOut(text, message);
  }

  // Immersive adds a vignette and ghosts that drift once; both end with the callout.
  const extras: HTMLElement[] = [];
  if (state.level === 'immersive' && !state.reduce && animationsOn()) {
    const vig = document.createElement('div');
    vig.className = 'vig';
    lay.prepend(vig);
    extras.push(vig);
    [4, 11, 18].forEach((top, i) => {
      const ghost = document.createElement('div');
      ghost.className = 'drift';
      ghost.style.top = `${top}%`;
      ghost.style.animationDelay = `${i * 0.7}s`;
      ghost.innerHTML = GHOST_SVG;
      lay.append(ghost);
      extras.push(ghost);
    });
  }

  // One soft tone at the start of Possession, if the user turned sound on (Immersive only).
  const stopTone =
    state.level === 'immersive' && shouldPlayTone({ level: state.level, reduce: state.reduce, soundOn: state.sound === true })
      ? playTone()
      : () => {};

  const release = pushEscape(() => {
    closeCallout();
    return true;
  });
  const timer = window.setTimeout(() => closeCallout(), possessed ? POSSESSED_HOLD_MS : CALLOUT_HOLD_MS);
  callout = {
    key,
    close: () => {
      // Esc, Dismiss and the hold timeout end everything at once, sound included.
      stopTyping();
      stopPossessed();
      stopTone();
      release();
      window.clearTimeout(timer);
      box.remove();
      extras.forEach((n) => n.remove());
      callout = null;
    },
  };
  box.querySelector<HTMLButtonElement>('button')?.focus();
}
