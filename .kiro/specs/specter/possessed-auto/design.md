# Spec 15 — Possessed mode and automatic findings (Design)

## Flow

1. Content script detects an agreement page (rules, on device).
2. `autoFind`: extract the page, `ruleFindings`, `showMarks`, `configure`, `arrive()` (Possessed only), and
   `auto-findings-changed` to an open side panel.
3. With `autoAnalyze`: `auto-analyze` to the background → `autoAnalyze()` (opt-in, schema check, cache, budget)
   → `runAnalysis` → `auto-ai-findings` back to the tab → marks replaced, panel told again.
4. Side panel `loadAutoFindings(tabId)` asks the content script (`get-auto-findings`) and publishes into the
   findings store as mode `rules` or `ai`.

## Modules

| Part | File |
| --- | --- |
| Effect level type | `packages/core/src/schema.ts` (`EffectLevel`) |
| Rules | `packages/core/src/onDevice/index.ts` |
| Trigger and flash limits | `apps/extension/src/possession.ts` |
| Possessed scene | `apps/extension/src/possessedEffects.ts` |
| Callout and arrival | `apps/extension/src/possessionOverlay.ts` |
| Automatic AI | `apps/extension/src/autoAnalysis.ts`, `backgroundHandlers.ts` |
| Panel | `src/autoFindings.ts`, `PageTab.tsx`, `FindingsTab.tsx`, `src/ui/AutoAnalysisCard.tsx` |
| Warning | `src/ui/PossessedWarning.tsx` |

## Decisions

- Flashing stays under three per second and white, even though the user asked for flashing without limits:
  above that rate flashing can trigger seizures in people with photosensitive epilepsy, and judges and users
  watching a demo cannot opt out in advance. It remains bright, sudden and frequent within that rate.
- On-device findings can trigger Possession: their quotes are exact, so they pass the same evidence rule.
- The drain uses `backdrop-filter` with an even-odd `clip-path` that leaves holes for the clause, the button
  and the warning, recomputed each frame while it shows.
