import Dexie, { type Table } from 'dexie';
import type { AgreementRecord, ConsentRecord, Reminder, SavedAgreement, SavedVersion } from '@specter/core';

export interface VersionRow {
  id?: number;
  agreementId: string;
  capturedAt: string;
  record: AgreementRecord;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

export interface DismissedTipRow {
  id: string;
  dismissedAt: string;
}

/**
 * Specter's local IndexedDB store.
 *
 * Version 1 (Spec 1): `agreements` and `versions` hold the first AgreementRecord shape, `settings` the
 * settings store, `dismissedTips` coach-mark dismissals. The app no longer writes `agreements` or `versions`.
 * Version 2 (Spec 8, the Graveyard): `saved` (one row per agreement), `savedVersions` (the text of each
 * save) and `consents` (the consent ledger). Nothing is written to them without a user action.
 */
export class SpecterDB extends Dexie {
  agreements!: Table<AgreementRecord, string>;
  versions!: Table<VersionRow, number>;
  settings!: Table<SettingRow, string>;
  dismissedTips!: Table<DismissedTipRow, string>;
  saved!: Table<SavedAgreement, string>;
  savedVersions!: Table<SavedVersion, string>;
  consents!: Table<ConsentRecord, string>;
  reminders!: Table<Reminder, string>;

  constructor() {
    super('specter');
    this.version(1).stores({
      agreements: 'id, domain, sourceUrl, capturedAt, documentHash',
      versions: '++id, agreementId, capturedAt',
      settings: 'key',
      dismissedTips: 'id',
    });
    this.version(2).stores({
      saved: 'id, domain, lastSavedAt',
      savedVersions: 'id, agreementId, savedAt',
      consents: 'id, domain, recordedAt, agreementId',
    });
    // Version 3 (Spec 11): reminders the user sets.
    this.version(3).stores({
      reminders: 'id, remindAt, agreementId, status',
    });
  }
}

export const db = new SpecterDB();
