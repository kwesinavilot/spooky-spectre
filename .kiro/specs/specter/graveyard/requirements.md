# Spec 8 — The Graveyard: Saving and Consent Search (Requirements)

The Graveyard remembers what the user chose to keep: snapshots of agreements they analyzed, and a ledger of
consent choices that Specter observed or the user confirmed. Rules: `.kiro/steering/product.md` ("Remember
only what was observed"), `privacy.md`, and `design.md` §6C (Findings, Settings), §6E (Graveyard), Flows 2,
3, 5 and 7.

## R1 Saving a snapshot

- R1.1 Findings has a **Save snapshot** button. Nothing about an agreement is stored before it is pressed.
- R1.2 A snapshot stores the extracted text, sections, coverage, verified findings, whether AI ran, and when.
  It never stores page text that was not part of the chosen document, keys, or form values.
- R1.3 Saving the same agreement again with the same text adds no version. The panel says "No changes in the
  text since you saved this." If the first save had no AI findings and this one does, the findings are filled
  in on the existing version.
- R1.4 Saving after the text changed adds a new version under the same agreement. An agreement is the same
  when its address (host and path) and kind match.
- R1.5 After saving, the panel shows "Saved to Graveyard" with **View**, which opens that agreement in the
  Graveyard.

## R2 Consent records

- R2.1 Consent records are a ledger separate from documents. Each has a date, domain, subject (cookies or an
  agreement), choice (accepted, rejected, customized, unknown), provenance (`Observed click` or `User
  confirmed`), and optionally a note, the control's label, and the agreement and version it relates to.
- R2.2 **Record my choice** (Findings, after saving, and the Graveyard) saves a `user_confirmed` record from an
  explicit choice and an optional note.
- R2.3 **Observed click.** Only with "Offer to log consent choices" on: when the user clicks a detected cookie
  control whose label clearly means accept or reject, Specter offers "Save this choice? Accepted all cookies
  on example.com" with **Save** and **Not now**. Save stores an `observed_click` record. Specter never
  infers a choice from a closed banner, a navigation, or a "Manage" click, never blocks or delays the click,
  and never reads anything else.
- R2.4 Every list of records says "A record is a note, not legal proof." A changed policy is never shown as a
  new consent.

## R3 The Graveyard page

- R3.1 Left nav: Agreements, Consent history, Changes (Spec 9, shown as "Next"), Reminders (disabled, "Later"),
  and Your data. Footer: storage used.
- R3.2 Agreements: searchable list by domain, title, kind, last saved date and number of versions. Row
  actions: **Open** and **Delete** (inline confirm). Compare and Recheck arrive with Spec 9.
- R3.3 Open shows the agreement: its versions (newest first), and for the chosen version its coverage, the
  verified findings with their quotes and sections, and the consent records linked to it.
- R3.4 Consent history: the ledger, newest first, with provenance chips, an **Add entry** form, and delete
  with an inline confirm.
- R3.5 Search covers saved agreements (domain, title, findings, text) and consent records (domain, choice,
  note, control label). It searches only what is saved; it never implies knowledge of choices made elsewhere.
- R3.6 Opening the Graveyard with an agreement id opens that agreement.

## R4 Your data

- R4.1 Size used, **Export JSON** and **Delete all**, in the Graveyard, in side panel Settings (Spec 6 task 17)
  and in Options.
- R4.2 Export downloads all saved agreements, versions and consent records as one JSON file, at once, and shows
  a short confirmation. It contains no keys and no settings.
- R4.3 Delete all needs a confirm dialog that names the amounts ("Delete all 3 saved agreements and 2 consent
  records?") with Cancel as the default focus. Deleting a single record uses an inline confirm.
- R4.4 After a change in one surface, open Graveyard pages and the side panel refresh.

## R5 Side panel Page tab

- R5.1 When agreements from this site are saved, the Page tab lists up to two (title, saved date) with **Open**.

## Acceptance

Analyze the Streamly terms, press Save snapshot, then View: the Graveyard opens on that agreement with its
findings. Save again: "No changes in the text". Record "Accepted": it appears in Consent history as User
confirmed. Turn on consent logging, click "Reject all" on the cookie demo: the panel offers to save it as an
Observed click. Search "renew": the Streamly agreement is found. Export JSON downloads a file. Delete all names
the counts and empties the Graveyard.
