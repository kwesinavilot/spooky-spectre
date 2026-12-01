import { useEffect, useState } from 'react';
import { getPrefs, onPrefsChanged, type SpecterPrefs } from '../prefs';

export type MotionLevel = SpecterPrefs['effectLevel'];

/** The effect level to use for extension-page effects. Reduced motion forces Quiet while respected. */
export function resolveMotion(level: MotionLevel, respectReducedMotion: boolean, systemReduces: boolean): MotionLevel {
  return respectReducedMotion && systemReduces ? 'quiet' : level;
}

function systemReduces(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** The current motion level, or null until the settings are read (render nothing animated until then). */
export function useMotionLevel(): MotionLevel | null {
  const [level, setLevel] = useState<MotionLevel | null>(null);
  useEffect(() => {
    const apply = (p: SpecterPrefs) => setLevel(resolveMotion(p.effectLevel, p.respectReducedMotion, systemReduces()));
    void getPrefs().then(apply);
    return onPrefsChanged(apply);
  }, []);
  return level;
}
