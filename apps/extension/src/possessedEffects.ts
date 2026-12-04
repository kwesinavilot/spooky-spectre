/**
 * Possessed mode on the page (Spec 15). Starts every effect at once and returns one function that ends
 * them all (Esc, Dismiss, or the hold running out). Runs only for a verified, high-impact finding, never
 * under reduced motion, and only after the user chose Possessed and accepted its warning.
 *
 * Effects: the page drains to grey except the clause, the button and the warning; white lightning (bursts
 * of at most three flashes a second, never red); a ghost lunges at the screen; blood drips from the top;
 * the edges darken and breathe; two hands creep toward the button and stop short of it; a face rises behind
 * the warning and its eyes follow the pointer; the clause shivers; up to five ghosts drift past; the cursor
 * becomes a ghost; a stinger, a drone and a heartbeat play; the device's own voice whispers the warning.
 *
 * Nothing here blocks the page: every layer ignores the pointer, nothing covers the button, and the site's
 * click always works. Text from the finding is set with textContent; SVG markup is constant.
 */
import { FLASH_MS, FLASH_TIMES_MS } from './possession';
import { markRects, setTremble } from './pageHighlight';

export interface PossessedOptions {
  layer: HTMLElement;
  /** The finding being possessed: its clause stays in colour and shivers. */
  findingId: string;
  /** The button the user is about to press, or the marker when there is none. */
  anchor: () => DOMRect | null;
  /** The warning box, kept in colour. */
  callout: HTMLElement;
  /** What the voice whispers. */
  words: string;
  flashes: boolean;
  sound: boolean;
  whisper: boolean;
}

const GHOST =
  '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor" aria-hidden="true">' +
  '<path d="M5 21V11a7 7 0 0 1 14 0v10l-2.33-1.6L14.33 21 12 19.4 9.67 21 7.33 19.4Z"/>' +
  '<ellipse cx="9.3" cy="11.2" rx="1.25" ry="1.8" fill="#0D101B"/><ellipse cx="14.7" cy="11.2" rx="1.25" ry="1.8" fill="#0D101B"/>' +
  '<path d="M10 16.2q2-1.6 4 0" stroke="#0D101B" stroke-width=".9" fill="none" stroke-linecap="round"/></svg>';

const DRIFT_GHOST =
  '<svg width="34" height="34" viewBox="0 0 24 24" fill="rgba(199,167,255,.75)" aria-hidden="true">' +
  '<path d="M5 21V11a7 7 0 0 1 14 0v10l-2.33-1.6L14.33 21 12 19.4 9.67 21 7.33 19.4Z"/></svg>';

/** A long-fingered spectral hand, reaching right. Mirrored for the right side. */
const HAND =
  '<svg viewBox="0 0 220 120" width="220" height="120" fill="currentColor" aria-hidden="true">' +
  '<path d="M0 52 C40 48 70 46 96 48 L150 30 C158 27 162 35 155 39 L112 56 L176 44 C185 42 188 52 180 54 L116 66 ' +
  'L182 66 C191 66 191 76 182 76 L114 78 L168 90 C176 92 173 102 165 100 L106 90 C92 96 60 92 0 86 Z"/></svg>';

const FACE =
  '<svg viewBox="0 0 260 260" width="260" height="260" aria-hidden="true">' +
  '<path fill="currentColor" d="M30 250V120a100 100 0 0 1 200 0v130l-33-22-34 22-33-22-33 22-34-22Z"/>' +
  '<g fill="#000"><ellipse cx="92" cy="122" rx="22" ry="30"/><ellipse cx="168" cy="122" rx="22" ry="30"/>' +
  '<ellipse cx="130" cy="196" rx="20" ry="28"/></g>' +
  '<g fill="#DC4667"><circle class="pupil" cx="92" cy="126" r="6"/><circle class="pupil" cx="168" cy="126" r="6"/></g></svg>';

const CURSOR =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 24 24'%3E" +
  "%3Cpath d='M5 21V11a7 7 0 0 1 14 0v10l-2.33-1.6L14.33 21 12 19.4 9.67 21 7.33 19.4Z' fill='%23C7A7FF' stroke='%230D101B'/%3E" +
  "%3Ccircle cx='9.5' cy='11' r='1.2' fill='%230D101B'/%3E%3Ccircle cx='14.5' cy='11' r='1.2' fill='%230D101B'/%3E%3C/svg%3E\") 16 16, auto";

function div(className: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = className;
  return d;
}

/** An even-odd clip path covering the viewport with holes for the given boxes. */
function clipWithHoles(holes: DOMRect[], pad = 6): string {
  const w = window.innerWidth;
  const h = window.innerHeight;
  let d = `M0 0H${w}V${h}H0Z`;
  for (const r of holes) {
    const x = Math.max(0, r.left - pad);
    const y = Math.max(0, r.top - pad);
    const x2 = Math.min(w, r.right + pad);
    const y2 = Math.min(h, r.bottom + pad);
    if (x2 <= x || y2 <= y) continue;
    d += `M${x} ${y}H${x2}V${y2}H${x}Z`;
  }
  return `path(evenodd, '${d}')`;
}

/* ---------------------------------------------------------------- sound */

/**
 * Browsers allow sound and speech only after the user has clicked, tapped or typed on the page. Possessed
 * can fire as the page loads, before that. Creating audio then only logs "The AudioContext was not allowed
 * to start" and stays silent, so Specter waits: it starts the sound at the user's first click or key press
 * while the scare is still showing. The listeners are passive and never stop the page's own handling.
 * Returns a function that cancels the wait or stops what started.
 */
export function whenActivated(start: () => () => void): () => void {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (!activation || activation.hasBeenActive) return start();
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;
  let stop: (() => void) | null = null;
  let cancelled = false;
  const go = () => {
    events.forEach((e) => window.removeEventListener(e, go, true));
    if (!cancelled) stop = start();
  };
  events.forEach((e) => window.addEventListener(e, go, { capture: true, passive: true }));
  return () => {
    cancelled = true;
    events.forEach((e) => window.removeEventListener(e, go, true));
    stop?.();
  };
}

/** One audio context per page, reused, so repeated scares do not run into the browser's context limit. */
let shared: AudioContext | null = null;

export function audioContext(): AudioContext | null {
  if (shared && shared.state !== 'closed') {
    if (shared.state === 'suspended') void shared.resume().catch(() => {});
    return shared;
  }
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    shared = new Ctx();
    if (shared.state === 'suspended') void shared.resume().catch(() => {});
    return shared;
  } catch {
    return null;
  }
}

/** Stinger, drone and heartbeat. Returns a stop function. */
function playDread(): () => void {
  const ctx = audioContext();
  if (!ctx) return () => {};
  const t = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);

  // Stinger: a noise burst through a sweeping filter, and a falling, grinding tone.
  const noise = ctx.createBuffer(1, ctx.sampleRate * 1.4, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(2400, t);
  band.frequency.exponentialRampToValueAtTime(300, t + 1.2);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.35, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
  src.connect(band).connect(ng).connect(master);
  src.start(t);
  const fall = ctx.createOscillator();
  fall.type = 'sawtooth';
  fall.frequency.setValueAtTime(520, t);
  fall.frequency.exponentialRampToValueAtTime(48, t + 1.4);
  const fg = ctx.createGain();
  fg.gain.setValueAtTime(0.16, t);
  fg.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  fall.connect(fg).connect(master);
  fall.start(t);
  fall.stop(t + 1.6);

  // Drone: two low tones a few hertz apart, so they beat slowly.
  const drone = ctx.createGain();
  drone.gain.setValueAtTime(0, t);
  drone.gain.linearRampToValueAtTime(0.09, t + 1.5);
  drone.connect(master);
  const tones = [55, 58.3, 82.4].map((f) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(drone);
    o.start(t);
    return o;
  });

  // Heartbeat: lub-dub, about once a second, getting a little faster.
  const beat = (at: number) => {
    for (const [offset, level] of [
      [0, 0.5],
      [0.22, 0.32],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(70, at + offset);
      o.frequency.exponentialRampToValueAtTime(38, at + offset + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at + offset);
      g.gain.exponentialRampToValueAtTime(level, at + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + offset + 0.2);
      o.connect(g).connect(master);
      o.start(at + offset);
      o.stop(at + offset + 0.25);
    }
  };
  let next = t + 1.2;
  for (let i = 0; i < 12; i++) {
    beat(next);
    next += Math.max(0.62, 1.05 - i * 0.04);
  }

  return () => {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
    window.setTimeout(() => {
      tones.forEach((o) => {
        try {
          o.stop();
        } catch {
          // Already stopped.
        }
      });
      // The context stays open for the next scare on this page; only this scene's sounds are cut off.
      master.disconnect();
    }, 200);
  };
}

/** The device's own voice, low and slow. Uses a local voice when one is available; nothing is sent. */
function whisper(words: string): () => void {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return () => {};
  const u = new SpeechSynthesisUtterance(words);
  const voices = synth.getVoices();
  const local = voices.filter((v) => v.localService && v.lang.startsWith('en'));
  const deep = local.find((v) => /male|david|daniel|fred|alex|george|guy|mark/i.test(v.name)) ?? local[0];
  if (deep) u.voice = deep;
  u.rate = 0.72;
  u.pitch = 0.1;
  u.volume = 1;
  synth.cancel();
  const timer = window.setTimeout(() => synth.speak(u), 900);
  return () => {
    window.clearTimeout(timer);
    synth.cancel();
  };
}

/* ---------------------------------------------------------------- start */

export function startPossessed(o: PossessedOptions): () => void {
  const nodes: HTMLElement[] = [];
  const timers: number[] = [];
  const stops: (() => void)[] = [];
  const add = <T extends HTMLElement>(n: T, first = false): T => {
    if (first) o.layer.prepend(n);
    else o.layer.append(n);
    nodes.push(n);
    return n;
  };

  // The page drains to grey; the clause, the button and the warning keep their colour.
  const drain = add(div('drain'), true);
  let raf = 0;
  const holes = () => {
    const a = o.anchor();
    drain.style.clipPath = clipWithHoles([...markRects(o.findingId), ...(a ? [a] : []), o.callout.getBoundingClientRect()]);
    raf = requestAnimationFrame(holes);
  };
  holes();
  requestAnimationFrame(() => drain.classList.add('on'));

  // The edges darken and breathe.
  add(div('dread'), true);

  // Lightning: bursts of white, at most three flashes in any second, never red.
  if (o.flashes) {
    const flash = add(div('flash'));
    for (const at of FLASH_TIMES_MS) {
      flash.animate([{ opacity: 0 }, { opacity: 0.88, offset: 0.3 }, { opacity: 0 }], {
        duration: FLASH_MS,
        delay: at,
        easing: 'linear',
      });
    }
  }

  // A ghost lunges at the screen.
  const lunge = add(div('lunge'));
  lunge.innerHTML = GHOST;
  timers.push(window.setTimeout(() => lunge.remove(), 900));

  // Blood drips from the top edge.
  for (let i = 0; i < 9; i++) {
    const d = add(div('drip'));
    d.style.left = `${6 + i * 11 + Math.random() * 5}%`;
    d.style.setProperty('--h', `${50 + Math.random() * 140}px`);
    d.style.animationDelay = `${Math.random() * 0.9}s`;
  }

  // Two hands creep toward the button and stop short of it.
  const a = o.anchor();
  if (a) {
    const y = Math.min(Math.max(a.top + a.height / 2 - 60, 8), window.innerHeight - 128);
    const left = add(div('hand'));
    left.innerHTML = HAND;
    left.style.top = `${y}px`;
    left.style.left = '-230px';
    const right = add(div('hand'));
    right.innerHTML = HAND;
    right.style.top = `${y + 18}px`;
    right.style.left = `${window.innerWidth + 10}px`;
    right.style.transform = 'scaleX(-1)';
    const stopLeft = Math.max(0, a.left - 150 - 220 + 230);
    const stopRight = Math.max(0, window.innerWidth + 10 - (a.right + 150));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        left.style.transform = `translateX(${Math.min(stopLeft, window.innerWidth)}px)`;
        right.style.transform = `scaleX(-1) translateX(${Math.min(stopRight, window.innerWidth)}px)`;
      }),
    );
  }

  // A face rises behind the warning; its eyes follow the pointer.
  const face = add(div('face'), true);
  face.innerHTML = FACE;
  const box = o.callout.getBoundingClientRect();
  face.style.left = `${Math.min(Math.max(box.left + box.width / 2 - 130, 0), window.innerWidth - 260)}px`;
  face.style.top = `${Math.max(box.top - 170, 0)}px`;
  timers.push(window.setTimeout(() => face.classList.add('on'), 500));
  const pupils = Array.from(face.querySelectorAll<SVGCircleElement>('.pupil'));
  const follow = (e: PointerEvent) => {
    const r = face.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy) || 1;
    const k = Math.min(9, len / 30);
    for (const p of pupils) p.style.transform = `translate(${(dx / len) * k}px,${(dy / len) * k}px)`;
  };
  window.addEventListener('pointermove', follow, { passive: true });

  // Ghosts drift past.
  [6, 14, 26, 62, 78].forEach((top, i) => {
    const g = add(div('drift'));
    g.style.top = `${top}%`;
    g.style.animationDelay = `${0.2 + i * 0.55}s`;
    g.innerHTML = DRIFT_GHOST;
  });

  // The clause shivers.
  setTremble(o.findingId, true);

  // The cursor becomes a ghost. The page's own cursor comes back afterwards.
  const root = document.documentElement;
  const previousCursor = root.style.cursor;
  root.style.cursor = CURSOR;

  // Sound and voice start now if the user has already interacted with the page, otherwise at their first
  // click or key press while the scene is showing.
  if (o.sound) stops.push(whenActivated(playDread));
  if (o.whisper) stops.push(whenActivated(() => whisper(o.words)));

  return () => {
    cancelAnimationFrame(raf);
    timers.forEach((t) => window.clearTimeout(t));
    window.removeEventListener('pointermove', follow);
    setTremble(o.findingId, false);
    root.style.cursor = previousCursor;
    stops.forEach((s) => s());
    nodes.forEach((n) => n.remove());
  };
}

/** Types the warning out a letter at a time. The full text is the box's accessible name from the start. */
export function typeOut(el: HTMLElement, text: string): () => void {
  el.textContent = '';
  let i = 0;
  const timer = window.setInterval(() => {
    i += 1;
    el.textContent = text.slice(0, i);
    if (i >= text.length) window.clearInterval(timer);
  }, 28);
  return () => {
    window.clearInterval(timer);
    el.textContent = text;
  };
}
