import { z } from 'zod';

/**
 * Single source of truth for Specter's data models (Part 4 of the master prompt).
 * Types are inferred from the Zod schemas; never hand-write the TS types separately.
 * Prompting rules: quote exactly; never infer amounts/dates not in the text;
 * separate what the text states from what it implies; list what is not specified;
 * do not mention legality.
 */

export const Concern = z.enum(['low', 'medium', 'high']);
export type Concern = z.infer<typeof Concern>;

export const Category = z.enum([
  'billing',
  'cancellation',
  'privacy',
  'content_rights',
  'disputes',
  'account_control',
  'liability',
]);
export type Category = z.infer<typeof Category>;

export const Effect = z.enum(['whisper', 'hand', 'haunting', 'possession']);
export type Effect = z.infer<typeof Effect>;

/**
 * How theatrical Specter is on the page (design steering §5). Possessed (Spec 15) is opt-in and adds
 * flashing, sound and jump scares on top of Immersive.
 */
export const EffectLevel = z.enum(['possessed', 'immersive', 'subtle', 'quiet']);
export type EffectLevel = z.infer<typeof EffectLevel>;

export const Evidence = z
  .object({
    sectionId: z.string().min(1),
    exactQuote: z.string().min(1),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().nonnegative(),
  })
  .refine((e) => e.startOffset <= e.endOffset, {
    message: 'startOffset must be <= endOffset',
  });
export type Evidence = z.infer<typeof Evidence>;

export const ClauseFinding = z.object({
  id: z.string().min(1),
  category: Category,
  summary: z.string().min(1),
  implication: z.string().min(1),
  evidence: Evidence,
  concern: Concern,
  confidence: z.number().min(0).max(1),
  conditions: z.array(z.string()),
  notStated: z.array(z.string()),
  suggestedQuestions: z.array(z.string()),
  effect: Effect,
  verified: z.boolean(),
  /**
   * Who read the clause (Spec 15): `ai`, or `rules` for on-device findings. The quote is exact either way;
   * rules findings are labelled "Found on device". Absent means AI (findings saved before 0.18.0).
   */
  source: z.enum(['ai', 'rules']).optional(),
});
export type ClauseFinding = z.infer<typeof ClauseFinding>;

export const ConsentAction = z.enum(['accepted', 'declined', 'customized', 'unsure']);
export type ConsentAction = z.infer<typeof ConsentAction>;

export const EvidenceType = z.enum(['observed_click', 'user_confirmed']);
export type EvidenceType = z.infer<typeof EvidenceType>;

export const Consent = z.object({
  action: ConsentAction,
  observedAt: z.string().datetime(),
  evidenceType: EvidenceType,
});
export type Consent = z.infer<typeof Consent>;

export const AgreementRecord = z.object({
  id: z.string().min(1),
  domain: z.string().min(1),
  sourceUrl: z.string().min(1),
  title: z.string().min(1),
  capturedAt: z.string().datetime(),
  documentHash: z.string().min(1),
  extractedText: z.string(),
  completeness: z.number().min(0).max(1),
  findings: z.array(ClauseFinding),
  consent: Consent.optional(),
  previousVersionId: z.string().optional(),
  trialEndsAt: z.string().datetime().optional(),
});
export type AgreementRecord = z.infer<typeof AgreementRecord>;

/* ------------------------------------------------------------------ */
/* Spec 2: detection and extraction                                    */
/* ------------------------------------------------------------------ */

export const AgreementKind = z.enum([
  'cookie_banner',
  'terms_of_service',
  'privacy_policy',
  'cookie_policy',
  'subscription_terms',
  'eula',
  'consent_checkbox',
]);
export type AgreementKind = z.infer<typeof AgreementKind>;

export const TextQuote = z.object({
  exact: z.string(),
  prefix: z.string(),
  suffix: z.string(),
});
export type TextQuote = z.infer<typeof TextQuote>;

/** Where an element is, so later specs can find it on the live page again. */
export const ElementAnchor = z.object({
  /** CSS path from the root; shadow boundaries are joined with ' >>> '. */
  cssPath: z.string(),
  quote: TextQuote,
});
export type ElementAnchor = z.infer<typeof ElementAnchor>;

export const ControlRole = z.enum(['accept_all', 'reject_optional', 'manage', 'other']);
export type ControlRole = z.infer<typeof ControlRole>;

export const CookieControl = z.object({
  role: ControlRole,
  label: z.string().max(80),
  /** 'uncertain' when the element is not a real button or the label is ambiguous. */
  certainty: z.enum(['detected', 'uncertain']),
  anchor: ElementAnchor,
});
export type CookieControl = z.infer<typeof CookieControl>;

export const PolicyLink = z.object({
  kind: z.enum(['terms', 'privacy', 'cookies', 'subscription', 'other']),
  text: z.string().max(120),
  url: z.string().url(),
  isPdf: z.boolean(),
});
export type PolicyLink = z.infer<typeof PolicyLink>;

/**
 * A button the user presses to agree (submit on a sign-up or payment form).
 * Spec 6 watches these for the moment-of-agreement trigger (design steering 5.3).
 */
export const ActionControl = z.object({
  kind: z.enum(['submit']),
  label: z.string().max(80),
  anchor: ElementAnchor,
});
export type ActionControl = z.infer<typeof ActionControl>;

/**
 * A sign worth checking on a page (Spec 14). Rules only, on the device. A sign is never a verdict: it
 * names what was seen (an address, a field type, a short quoted phrase) so the user can check it.
 * Never holds field values or page body text.
 */
export const PageSignKind = z.enum([
  'lookalike_domain',
  'brand_in_domain',
  'brand_mismatch_login',
  'punycode_domain',
  'insecure_login',
  'form_posts_elsewhere',
  'secret_request',
  'link_text_mismatch',
]);
export type PageSignKind = z.infer<typeof PageSignKind>;

export const PageSign = z.object({
  kind: PageSignKind,
  /** `strong` signs light the toolbar dot; `moderate` ones only appear in the Page tab. */
  strength: z.enum(['strong', 'moderate']),
  /** The page's own domain. */
  domain: z.string().max(253),
  /** Brand name, for example "PayPal", when the sign is about one. */
  brand: z.string().max(40).optional(),
  /** One of the brand's own domains, for comparison. */
  brandDomain: z.string().max(253).optional(),
  /** Where a form sends, or where a link goes. */
  target: z.string().max(253).optional(),
  /** Which sensitive field the page has. Only its presence is read, never its value. */
  field: z.enum(['password', 'card', 'secret']).optional(),
  /** A short quoted phrase or link text from the page. */
  quote: z.string().max(120).optional(),
});
export type PageSign = z.infer<typeof PageSign>;

/** The AI's reading of the signs (Spec 14 R4). Each point cites `sign:<n>` or `page:<sectionId>` passages. */
export const PageInvestigation = z.object({
  summary: z.string().max(1200),
  points: z
    .array(z.object({ text: z.string().min(1).max(600), citations: z.array(z.string().max(80)).max(6) }))
    .max(8),
  checks: z.array(z.string().max(300)).max(5).default([]),
  notStated: z.array(z.string().max(300)).max(5).default([]),
});
export type PageInvestigation = z.infer<typeof PageInvestigation>;

export const Unreadable = z.object({
  where: z.enum(['closed_shadow_root', 'cross_origin_frame']),
  note: z.string(),
});
export type Unreadable = z.infer<typeof Unreadable>;

export const DetectionResult = z.object({
  /** Origin and path only. Never the query string or hash. */
  url: z.string(),
  kinds: z.array(AgreementKind),
  signals: z.array(z.string()),
  cookieControls: z.array(CookieControl),
  noRejectControlFound: z.boolean(),
  actionControls: z.array(ActionControl),
  links: z.array(PolicyLink),
  unreadable: z.array(Unreadable),
  isPdf: z.boolean(),
  confidence: z.number().min(0).max(1),
  detectedAt: z.string().datetime(),
  /** Signs worth checking (Spec 14). Absent in results from before 0.17.0. */
  pageSigns: z.array(PageSign).max(8).optional(),
});
export type DetectionResult = z.infer<typeof DetectionResult>;

export const CompletenessReasonCode = z.enum([
  'collapsed_section',
  'read_more',
  'pagination',
  'closed_shadow_root',
  'cross_origin_frame',
  'may_not_have_loaded',
  'page_changed',
]);
export type CompletenessReasonCode = z.infer<typeof CompletenessReasonCode>;

export const CompletenessReason = z.object({
  code: CompletenessReasonCode,
  /** Plain words shown to the user. */
  message: z.string(),
  estimatedChars: z.number().int().nonnegative().optional(),
});
export type CompletenessReason = z.infer<typeof CompletenessReason>;

export const Section = z
  .object({
    id: z.string().min(1),
    heading: z.string(),
    level: z.number().int().min(1).max(6),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().nonnegative(),
    anchor: ElementAnchor,
  })
  .refine((s) => s.startOffset <= s.endOffset, {
    message: 'startOffset must be <= endOffset',
  });
export type Section = z.infer<typeof Section>;

export const ExtractedDocument = z.object({
  url: z.string(),
  title: z.string(),
  kind: AgreementKind,
  source: z.enum(['page', 'modal', 'linked']),
  text: z.string(),
  sections: z.array(Section),
  documentHash: z.string().min(1),
  completeness: z.number().min(0).max(1),
  completenessReasons: z.array(CompletenessReason),
  extractedAt: z.string().datetime(),
});
export type ExtractedDocument = z.infer<typeof ExtractedDocument>;

/* ------------------------------------------------------------------ */
/* Spec 5: what the model is asked to return (validated on receipt)    */
/* ------------------------------------------------------------------ */

/**
 * One finding as the model proposes it. The model gives the quote; code finds
 * its offsets (the model never supplies offsets, so it cannot invent them).
 */
export const ModelFindingDraft = z.object({
  category: Category,
  summary: z.string().min(1).max(400),
  implication: z.string().min(1).max(400),
  evidence: z.object({
    sectionId: z.string().min(1),
    exactQuote: z.string().min(1).max(1200),
  }),
  concern: Concern,
  confidence: z.number().min(0).max(1),
  conditions: z.array(z.string().max(300)).max(8).default([]),
  notStated: z.array(z.string().max(300)).max(8).default([]),
  suggestedQuestions: z.array(z.string().max(200)).max(4).default([]),
});
export type ModelFindingDraft = z.infer<typeof ModelFindingDraft>;

export const ModelResponse = z.object({
  findings: z.array(ModelFindingDraft).max(20),
});
export type ModelResponse = z.infer<typeof ModelResponse>;

/* ------------------------------------------------------------------ */
/* Ask Specter                                                         */
/* ------------------------------------------------------------------ */

/** The model's reply to one question. Citations are checked against the sections sent. */
export const AskReply = z.object({
  /** What this agreement says, in plain words. Must be backed by `citations`. Empty for small talk. */
  answer: z.string().max(2000),
  /** General background, such as what a legal term usually means. Never shown as what the agreement says. */
  general: z.string().max(1200).nullable().default(null),
  citations: z.array(z.string()).max(8),
  notStated: z.boolean(),
  /** Questions the person might ask next. */
  followUps: z.array(z.string().max(160)).max(5).default([]),
});
export type AskReply = z.infer<typeof AskReply>;

/* ------------------------------------------------------------------ */
/* Spec 8: the Graveyard (saved agreements and the consent ledger)     */
/* ------------------------------------------------------------------ */

/** One agreement the user saved: an address and kind, with one or more versions. */
export const SavedAgreement = z.object({
  /** Host, path and kind, so the same agreement saved twice is one row. */
  id: z.string().min(1),
  domain: z.string().min(1),
  /** Origin and path only. */
  url: z.string().min(1),
  kind: AgreementKind,
  title: z.string(),
  firstSavedAt: z.string().datetime(),
  lastSavedAt: z.string().datetime(),
  latestVersionId: z.string().min(1),
  versionCount: z.number().int().positive(),
});
export type SavedAgreement = z.infer<typeof SavedAgreement>;

/** The text of an agreement as it was when saved, with the verified findings of that analysis. */
export const SavedVersion = z.object({
  id: z.string().min(1),
  agreementId: z.string().min(1),
  savedAt: z.string().datetime(),
  documentHash: z.string().min(1),
  title: z.string(),
  url: z.string().min(1),
  kind: AgreementKind,
  source: z.enum(['page', 'modal', 'linked']),
  text: z.string(),
  sections: z.array(Section),
  completeness: z.number().min(0).max(1),
  completenessReasons: z.array(CompletenessReason),
  /** Verified findings only. Empty when no AI ran. */
  findings: z.array(ClauseFinding),
  analysis: z.enum(['ai', 'limited']),
  extractedAt: z.string().datetime(),
});
export type SavedVersion = z.infer<typeof SavedVersion>;

export const ConsentChoice = z.enum(['accepted', 'rejected', 'customized', 'unknown']);
export type ConsentChoice = z.infer<typeof ConsentChoice>;

/**
 * A note of a consent choice. Observed clicks and what the user entered only, never inferred.
 * A record is a note, not legal proof.
 */
export const ConsentRecord = z.object({
  id: z.string().min(1),
  domain: z.string().min(1),
  recordedAt: z.string().datetime(),
  subject: z.enum(['cookies', 'agreement']),
  choice: ConsentChoice,
  provenance: EvidenceType,
  note: z.string().max(500).optional(),
  /** Label of the control clicked, for observed clicks. */
  controlLabel: z.string().max(80).optional(),
  agreementId: z.string().optional(),
  versionId: z.string().optional(),
});
export type ConsentRecord = z.infer<typeof ConsentRecord>;

/* Spec 11: reminders on dates the user chooses */

/** Days before the due date to be reminded. 0 is the morning of the due date. */
export const ReminderLead = z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(7)]);
export type ReminderLead = z.infer<typeof ReminderLead>;

/**
 * A reminder the user set, for example the end of a free trial. The due date is always the user's;
 * Specter never works one out from an agreement.
 */
export const Reminder = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  /** Local date, YYYY-MM-DD, as the user entered it. */
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  leadDays: ReminderLead,
  /** When the notification fires: the lead day at 09:00 local time. */
  remindAt: z.string().datetime(),
  agreementId: z.string().optional(),
  note: z.string().max(300).optional(),
  createdAt: z.string().datetime(),
  status: z.enum(['scheduled', 'notified', 'done']),
});
export type Reminder = z.infer<typeof Reminder>;

/** The Export JSON file. Holds saved data only: no keys, no settings. */
export const GraveyardExport = z.object({
  format: z.literal('specter-graveyard'),
  version: z.literal(1),
  exportedAt: z.string().datetime(),
  agreements: z.array(SavedAgreement),
  versions: z.array(SavedVersion),
  consents: z.array(ConsentRecord),
  reminders: z.array(Reminder).default([]),
});
export type GraveyardExport = z.infer<typeof GraveyardExport>;

/* ------------------------------------------------------------------ */
/* Spec 9: explaining what changed between two versions                */
/* ------------------------------------------------------------------ */

/** The model's explanation of changes. Each point cites `old:<id>` or `new:<id>` passages that were sent. */
export const ChangeExplanation = z.object({
  summary: z.string().min(1).max(1200),
  points: z
    .array(z.object({ text: z.string().min(1).max(600), citations: z.array(z.string()).max(6) }))
    .max(10),
  notStated: z.array(z.string().max(300)).max(6).default([]),
});
export type ChangeExplanation = z.infer<typeof ChangeExplanation>;
