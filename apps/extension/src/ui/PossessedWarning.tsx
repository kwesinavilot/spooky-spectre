import { Button, Card } from '@specter/ui';

/**
 * Shown before Possessed mode turns on (Spec 15), in onboarding step 4 and Settings. Possessed flashes
 * light, plays sound and fires jump scares, so it needs an explicit yes. Cancel keeps the current level.
 */
export function PossessedWarning({ onAccept, onCancel }: { onAccept: () => void; onCancel: () => void }) {
  // Cancel is the safe default, so it takes focus.
  return (
    <Card variant="high">
      <div role="alertdialog" aria-labelledby="possessed-warning-title" aria-describedby="possessed-warning-body">
        <h3 id="possessed-warning-title" className="text-h4 font-semibold text-fg">
          Possessed uses flashing lights
        </h3>
        <div id="possessed-warning-body" className="mt-2 space-y-2 text-small text-muted">
          <p>
            When Specter finds a serious clause, the screen flashes white, sound plays, a voice whispers and ghosts lunge
            at you. It can fire as soon as a page loads.
          </p>
          <p className="text-high-text">
            Do not use Possessed if you or anyone watching has photosensitive epilepsy or is sensitive to flashing light.
          </p>
          <p>
            Flashes stay under three a second. You can turn flashing, sound and the whisper off separately in Settings, and
            Esc stops everything at once. Your system's reduced-motion setting still switches effects off.
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="danger" onClick={onAccept}>
            Turn on Possessed
          </Button>
          <Button variant="quiet" onClick={onCancel} autoFocus>
            Keep my current mode
          </Button>
        </div>
      </div>
    </Card>
  );
}
