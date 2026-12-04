import { excerptParts, mostChanged, sideOf } from '@specter/core';
import { Button, Card, DiffText, GhostGlyph } from '@specter/ui';
import type { PreviousVersion } from '../versions';
import { useMotionLevel } from './motion';

/** Plays once per mount. Immersive rises with a ghost; Subtle crossfades; Quiet is instant (design §5.2). */
const CSS = `
@keyframes sv-res-rise{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
@keyframes sv-res-fade{from{opacity:0}to{opacity:1}}
@keyframes sv-res-ghost{0%{opacity:0;transform:translateY(12px)}30%{opacity:.8}100%{opacity:0;transform:translateY(-28px)}}
.sv-res-immersive{animation:sv-res-rise .5s ease-out 1 both}
.sv-res-subtle{animation:sv-res-fade .15s ease-out 1 both}
.sv-res-ghost{animation:sv-res-ghost 1.2s ease-out 1 both}
`;

function day(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

/**
 * Resurrection (Spec 9 R5): the old passage of the most changed section comes back beside the new one.
 * It states only what is known: when the user saved it, and whether they recorded accepting it. It never
 * says they agreed to the new text.
 */
export function Resurrection({
  previous,
  nowLabel,
  onCompare,
  compareHint,
}: {
  previous: PreviousVersion;
  /** "Now" or "Rechecked today". */
  nowLabel: string;
  onCompare?: () => void;
  /** Shown instead of the Compare button when the new text is not saved yet. */
  compareHint?: string;
}) {
  const level = useMotionLevel();
  const change = mostChanged(previous.comparison);
  if (!change || level === null) return null;
  const { counts } = previous.comparison;
  const parts = excerptParts(change.parts);
  const heading = change.after?.heading || change.before?.heading || 'Introduction';
  const memory = previous.accepted
    ? `You recorded accepting this on ${day(previous.accepted.recordedAt)}.`
    : `You saved this on ${day(previous.before.savedAt)}.`;
  const big = level === 'immersive' || level === 'possessed';
  const rise = big ? 'sv-res-immersive' : level === 'subtle' ? 'sv-res-subtle' : '';

  return (
    <Card variant="medium">
      <style>{CSS}</style>
      <div className="relative">
        {big ? (
          <span className="sv-res-ghost pointer-events-none absolute right-0 top-0 text-ghost" aria-hidden="true">
            <GhostGlyph size={28} />
          </span>
        ) : null}
        <h3 className="text-h4 font-semibold text-fg">This agreement changed since you saved it</h3>
        <p className="mt-1 text-small text-fg">
          {memory} The text is different now.
        </p>
        <p className="mt-1 text-caption text-muted">
          {counts.changed} {counts.changed === 1 ? 'section' : 'sections'} changed, {counts.added} added, {counts.removed} removed.
          The biggest change is in § {heading}.
        </p>
      </div>

      <div className="mt-3 space-y-2">
        <section aria-label="Then" className={`rounded-quote border border-line bg-inset p-3 ${rise}`}>
          <p className="mb-1 text-caption font-semibold text-muted">Then · saved {day(previous.before.savedAt)}</p>
          {change.before ? <DiffText segments={sideOf(parts, 'before')} /> : <p className="text-small text-muted">Not in the saved version.</p>}
        </section>
        <section aria-label={nowLabel} className="rounded-quote border border-line bg-inset p-3">
          <p className="mb-1 text-caption font-semibold text-muted">{nowLabel}</p>
          {change.after ? <DiffText segments={sideOf(parts, 'after')} /> : <p className="text-small text-muted">Removed from this version.</p>}
        </section>
      </div>

      <p className="mt-2 text-caption text-muted">A changed policy is not a new consent. Struck-through words were removed, underlined words added.</p>
      {onCompare ? (
        <Button className="mt-3" onClick={onCompare}>
          Compare versions
        </Button>
      ) : compareHint ? (
        <p className="mt-2 text-caption text-fg">{compareHint}</p>
      ) : null}
    </Card>
  );
}
