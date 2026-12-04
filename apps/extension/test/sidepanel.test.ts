import { describe, expect, it } from 'vitest';
import { create } from 'zustand';
import { createSidePanelState, type SidePanelState } from '../src/store/sidepanel';

const makeStore = () => create<SidePanelState>((set) => createSidePanelState(set));

describe('side panel navigation', () => {
  it('starts on the Page tab with no drill-in', () => {
    const s = makeStore().getState();
    expect(s.tab).toBe('page');
    expect(s.drill).toBeNull();
  });

  it('back from a drill-in returns to the same tab with its state intact', () => {
    const store = makeStore();
    store.getState().setTab('findings');
    store.getState().setStatus('agreement_detected');
    store.getState().openDrill('settings');
    expect(store.getState().drill).toBe('settings');
    store.getState().back();
    expect(store.getState().tab).toBe('findings');
    expect(store.getState().status).toBe('agreement_detected');
    expect(store.getState().drill).toBeNull();
  });

  it('switching tabs closes any drill-in', () => {
    const store = makeStore();
    store.getState().openDrill('ai');
    store.getState().setTab('ask');
    expect(store.getState().drill).toBeNull();
    expect(store.getState().tab).toBe('ask');
  });
});

describe('Open in Specter (from the page popover)', () => {
  it('switches to Findings with the finding to focus, and closes a drill-in', () => {
    const store = makeStore();
    store.getState().openDrill('settings');
    store.getState().focusFinding({ id: 'f1' });
    expect(store.getState()).toMatchObject({ tab: 'findings', drill: null, focus: { id: 'f1' } });
    store.getState().clearFocus();
    expect(store.getState().focus).toBeNull();
  });

  it('accepts only a well-formed message from the page', async () => {
    const { parseOpenFinding } = await import('../src/openFinding');
    const card = { id: 'f1', title: 'Renews monthly', impact: 'High impact', sentence: 'You pay until you cancel.' };
    expect(parseOpenFinding({ type: 'open-finding', id: 'f1', card, section: '4.2 Renewal' }, 7, 1000)).toEqual({
      tabId: 7,
      id: 'f1',
      card,
      section: '4.2 Renewal',
      at: 1000,
    });
    expect(parseOpenFinding({ type: 'open-finding', id: 'f1', card: { ...card, title: 5 } }, 7)).toBeNull();
    expect(parseOpenFinding({ type: 'focus-finding', id: 'f1' }, 7)).toBeNull();
    expect(parseOpenFinding({ type: 'open-finding', id: 'x'.repeat(201), card, section: '' }, 7)).toBeNull();
  });
});
