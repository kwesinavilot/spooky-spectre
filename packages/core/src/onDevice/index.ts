import type { Category, ClauseFinding, Concern, Effect, ExtractedDocument } from '../schema';
import { splitClauses } from '../classify';

/**
 * On-device findings (Spec 15). When an agreement is detected, these rules read its clauses on the device
 * and pick out the ones that most often matter: automatic renewal, charges after a trial, no refunds,
 * cancellation deadlines, arbitration and class-action waivers, selling or sharing data, terms that change
 * without notice, accounts closed at any time, and broad licences to your content.
 *
 * Each finding quotes its clause exactly as it appears in the document, so the quote check passes by
 * construction. A clause with a negation ("we do not sell") is skipped: rules cannot read negation, and
 * Specter never warns on a guess. Pure and deterministic; nothing is sent anywhere. Imported by the content
 * script without Zod (types only from the schema).
 */

export interface Rule {
  id: string;
  category: Category;
  concern: Concern;
  confidence: number;
  pattern: RegExp;
  summary: string;
  implication: string;
  /** A stronger confidence when this also matches, for example an amount next to "renews". */
  boost?: RegExp;
}

const AMOUNT = /(?:[$€£₵]|\b(?:GHS|USD|EUR|GBP|NGN|KES|ZAR)\b)\s?\d|\d[\d.,]*\s?(?:per|\/|a)\s?(?:month|year|week|mo|yr)\b/i;

export const RULES: Rule[] = [
  {
    id: 'auto_renew',
    category: 'billing',
    concern: 'high',
    confidence: 0.88,
    boost: AMOUNT,
    pattern: /\b(?:automatically|auto-?)\s?renew|\brenews? automatically\b|\bcontinuous(?:ly)? (?:billed|renew)/i,
    summary: 'Renews automatically',
    implication: 'You keep being charged until you cancel.',
  },
  {
    id: 'trial_charge',
    category: 'billing',
    concern: 'high',
    confidence: 0.87,
    boost: AMOUNT,
    pattern: /\b(?:after|when|at the end of|once)\b[^.]{0,40}\btrial\b[^.]{0,80}\b(?:charg|bill|pay|renew)/i,
    summary: 'Charges start when the trial ends',
    implication: 'The free trial turns into a paid plan unless you cancel in time.',
  },
  {
    id: 'no_refund',
    category: 'cancellation',
    concern: 'high',
    confidence: 0.87,
    pattern: /\bnon-?refundable\b|\bno refunds?\b|\brefunds? (?:are|will) not be (?:given|issued|provided)\b/i,
    summary: 'Payments are not refunded',
    implication: 'Money you pay may not come back, even for time you do not use.',
  },
  {
    id: 'cancel_deadline',
    category: 'cancellation',
    concern: 'high',
    confidence: 0.86,
    pattern: /\bcancel\w*\b[^.]{0,60}\b(?:at least|no later than|before)\b[^.]{0,30}\b\d+\s*(?:hours?|days?|business days?)\b/i,
    summary: 'You must cancel by a deadline',
    implication: 'Cancelling late may mean another charge.',
  },
  {
    id: 'arbitration',
    category: 'disputes',
    concern: 'high',
    confidence: 0.86,
    pattern: /\bbinding arbitration\b|\bclass[- ]action waiver\b|\bwaive\w*\b[^.]{0,60}\b(?:class action|jury trial|right to sue)\b/i,
    summary: 'Disputes go to arbitration, not court',
    implication: 'You may give up suing in court or joining a group claim.',
  },
  {
    id: 'sell_data',
    category: 'privacy',
    concern: 'high',
    confidence: 0.86,
    pattern: /\b(?:sell|sold|rent)\b[^.]{0,60}\b(?:personal (?:data|information)|your (?:data|information))\b|\b(?:personal (?:data|information)|your (?:data|information))\b[^.]{0,60}\b(?:sold|sell|rent)\b/i,
    summary: 'Your information may be sold',
    implication: 'Others may pay for data about you.',
  },
  {
    id: 'share_data',
    category: 'privacy',
    concern: 'medium',
    confidence: 0.8,
    pattern: /\b(?:share|disclose|transfer)\w*\b[^.]{0,80}\b(?:third part\w*|advertis\w*|partners?|affiliat\w*)\b/i,
    summary: 'Your information is shared with other companies',
    implication: 'Advertisers, partners or affiliates may receive data about you.',
  },
  {
    id: 'change_terms',
    category: 'account_control',
    concern: 'medium',
    confidence: 0.8,
    pattern: /\b(?:change|modify|update|amend)\w*\b[^.]{0,60}\b(?:at any time|without (?:prior )?notice|at our (?:sole )?discretion)\b/i,
    summary: 'The terms can change without notice',
    implication: 'What you agreed to may not stay the same.',
  },
  {
    id: 'terminate_account',
    category: 'account_control',
    concern: 'medium',
    confidence: 0.8,
    pattern: /\b(?:suspend|terminate|close|disable)\w*\b[^.]{0,50}\b(?:account|access|service)\b[^.]{0,50}\b(?:at any time|without (?:prior )?notice|for any reason)\b/i,
    summary: 'Your account can be closed at any time',
    implication: 'You could lose access, and what is in your account, without warning.',
  },
  {
    id: 'content_licence',
    category: 'content_rights',
    concern: 'medium',
    confidence: 0.8,
    pattern: /\b(?:perpetual|irrevocable|worldwide, royalty-free)\b[^.]{0,60}\blicen[cs]e\b/i,
    summary: 'They get a broad licence to your content',
    implication: 'What you post may be used by them, possibly forever.',
  },
];

const NEGATED = /\b(?:not|never|no longer|neither|nor|cannot)\b|\b(?:won|don|doesn|isn|aren)['’]t\b/i;
export const MAX_RULE_FINDINGS = 12;

const EFFECT: Record<Concern, Effect> = { high: 'possession', medium: 'haunting', low: 'whisper' };

/** On-device findings for one extracted agreement, high impact first, then document order. */
export function ruleFindings(doc: Pick<ExtractedDocument, 'text' | 'sections'>): ClauseFinding[] {
  const out: ClauseFinding[] = [];
  const used = new Set<string>();
  for (const section of doc.sections) {
    const body = doc.text.slice(section.startOffset, section.endOffset);
    for (const clause of splitClauses(body)) {
      if (clause.text.length < 20 || clause.text.length > 600) continue;
      for (const rule of RULES) {
        if (!rule.pattern.test(clause.text)) continue;
        // "No refunds" is itself the warning; any other negation flips the meaning, so skip it.
        if (rule.id !== 'no_refund' && NEGATED.test(clause.text)) continue;
        const start = section.startOffset + clause.start;
        const key = `${start}`;
        if (used.has(key)) break;
        used.add(key);
        out.push({
          id: `rule:${rule.id}:${section.id}:${start}`,
          category: rule.category,
          summary: rule.summary,
          implication: rule.implication,
          evidence: {
            sectionId: section.id,
            exactQuote: clause.text,
            startOffset: start,
            endOffset: section.startOffset + clause.end,
          },
          concern: rule.concern,
          confidence: rule.boost?.test(clause.text) ? Math.min(0.95, rule.confidence + 0.05) : rule.confidence,
          conditions: [],
          notStated: [],
          suggestedQuestions: [],
          effect: EFFECT[rule.concern],
          verified: true,
          source: 'rules',
        });
        break;
      }
    }
  }
  const order: Record<Concern, number> = { high: 0, medium: 1, low: 2 };
  return out
    .sort((a, b) => order[a.concern] - order[b.concern] || a.evidence.startOffset - b.evidence.startOffset)
    .slice(0, MAX_RULE_FINDINGS);
}
