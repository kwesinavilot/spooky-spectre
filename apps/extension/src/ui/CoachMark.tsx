import { useEffect, useState } from 'react';
import { Button, Card } from '@specter/ui';
import { dismissTip, isTipDismissed, TIPS, type TipId } from '../tips';

/**
 * A one-time tip (Spec 12 R5). Sits in the flow, never over content, and disappears for good once
 * dismissed. Renders nothing until the dismissal state is known, so it never flashes.
 */
export function CoachMark({ id }: { id: TipId }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    void isTipDismissed(id).then((dismissed) => {
      if (live) setShow(!dismissed);
    });
    return () => {
      live = false;
    };
  }, [id]);
  if (!show) return null;
  const tip = TIPS[id];
  return (
    <Card variant="dashed">
      <div role="note" aria-label={`Tip: ${tip.title}`}>
        <p className="text-h4 font-semibold text-fg">{tip.title}</p>
        <p className="mt-1 text-small text-muted">{tip.text}</p>
        <Button
          className="mt-2"
          variant="quiet"
          onClick={() => {
            setShow(false);
            void dismissTip(id);
          }}
        >
          Got it
        </Button>
      </div>
    </Card>
  );
}
