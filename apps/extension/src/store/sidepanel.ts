import { create } from 'zustand';
import type { HighlightCard } from '../messaging';

/** Bottom-nav tabs (design steering 6C). History opens the Graveyard instead of a tab. */
export type SidePanelTab = 'page' | 'findings' | 'ask';
/** Drill-in screens that replace the body and show a back arrow. */
export type DrillIn = 'settings' | 'ai';
/** Page tab state; grows in Spec 2 Phase 6 (design steering section 8). */
export type SidePanelStatus = 'idle' | 'agreement_detected' | 'extracting' | 'unsupported_page';

/** A finding to bring into view, from "Open in Specter" on the page. */
export interface FocusRequest {
  id: string;
  /** The popover's card, shown when the panel no longer holds the analysis. */
  card?: HighlightCard;
  section?: string;
}

/** The clause an "Explain" question is about: its section is always sent with the question. */
export interface AskFocus {
  sectionId: string;
  quote: string;
}

export interface SidePanelState {
  tab: SidePanelTab;
  drill: DrillIn | null;
  status: SidePanelStatus;
  /** A question waiting in the Ask box, set by "Explain" on a finding. Cleared once the Ask tab takes it. */
  askDraft: string | null;
  /** The clause behind `askDraft`, if any. */
  askFocus: AskFocus | null;
  /** The finding to scroll to and focus in Findings. Cleared by the Findings tab once handled. */
  focus: FocusRequest | null;
  setTab: (tab: SidePanelTab) => void;
  focusFinding: (request: FocusRequest) => void;
  clearFocus: () => void;
  /** Opens Ask with the question filled in. The user still presses send; nothing is sent. */
  askAbout: (question: string, focus?: AskFocus) => void;
  clearAskDraft: () => void;
  openDrill: (drill: DrillIn) => void;
  /** Back from a drill-in returns to the tab the user was on, with its state intact. */
  back: () => void;
  setStatus: (status: SidePanelStatus) => void;
}

export const createSidePanelState = (
  set: (partial: Partial<SidePanelState>) => void,
): SidePanelState => ({
  tab: 'page',
  drill: null,
  status: 'idle',
  askDraft: null,
  askFocus: null,
  focus: null,
  setTab: (tab) => set({ tab, drill: null }),
  focusFinding: (request) => set({ tab: 'findings', drill: null, focus: request }),
  clearFocus: () => set({ focus: null }),
  askAbout: (question, focus) => set({ tab: 'ask', drill: null, askDraft: question, askFocus: focus ?? null }),
  clearAskDraft: () => set({ askDraft: null }),
  openDrill: (drill) => set({ drill }),
  back: () => set({ drill: null }),
  setStatus: (status) => set({ status }),
});

export const useSidePanel = create<SidePanelState>((set) => createSidePanelState(set));
