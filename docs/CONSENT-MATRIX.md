# Consent matrix

24 Dec 2026. Which part of the product asks for consent, where it is enforced, and why some parts do not ask.
`test/unit/consent-matrix.test.ts` fails if a page, route, action or service is missing here.

**"Consent" means:** the signed-in person has accepted the current version of the Terms, the Privacy notice and
the age statement (`src/modules/auth/consent.ts`). All three texts are drafts until counsel approves them ⚖️.

**Two layers.** Pages, actions and routes ask first (`requireUserPage`, `requireUser`). The services ask again
(`requireConsent`, `requireRole`), so a forgotten check in a route hands out nothing. Both layers also stay
closed until the first admin has two-step verification (F-5).

Nothing in this document changes who has to consent. The open questions are in the last section.

## 1. Consent required

| Surface | Outer check | If missing |
|---|---|---|
| Pages `/dashboard`, `/c/new`, `/c/[id]/edit`, `/c/[id]/edit/[step]`, `/c/[id]/preview`, `/c/[id]/share` | `requireUserPage` (`/c/[id]/edit` only redirects to its first step) | Sent to `/welcome` |
| Route `/c/[id]/frame` (preview), `/c/[id]/download` (files, QR, archive) | `requireUser` | 412 |
| Route `/media/[assetId]/[width]` (own photos) | `requireUser` | 412 |
| Routes `/api/media/upload/[assetId]`, `/api/media/blob` (uploads) | `requireUser`; the storage provider's completion call carries a signed token issued after that check | 412 |
| Actions: `createCelebrationAction`, `importDraftAction`, `saveBasicsAction`, `savePrincipalsAction`, `saveFamiliesAction`, `saveEventsAction`, `saveWordsAction`, `saveDesignAction`, `duplicateAction`, `deleteAction`, `restoreAction` | `requireUser` | Message |
| Actions: `setPhotoMetaAction`, `setCoverAction`, `reorderAction`, `removePhotoAction`, `initiateUploadAction`, `completeUploadAction` | `requireUser` | Message |
| Actions: `submitAction`, `withdrawAction`, `unpublishAction`, `republishAction`, `resubmitVersionAction`, `changeSlugAction`, `reviewLinkAction`, `revokeReviewLinksAction`, `archivePlanAction`, `prepareArchiveFileAction` | `requireUser` | Message |

Submitting also needs the publishing statement each time, which covers the other people named and pictured.

| Services (inner check) | How |
|---|---|
| `createCelebration`, `importLocalDraft`, `listCelebrations`, `listDeleted` | `requireConsent` |
| `getForEdit`, `saveBasics`, `savePrincipals`, `saveFamilies`, `saveEvents`, `saveWords`, `saveDesign`, `duplicateCelebration`, `softDeleteCelebration`, `restoreCelebration` | `requireRole`, which asks for consent first |
| `initiateUpload`, `authorizeBlobUpload`, `receiveLocalUpload`, `completeUpload`, `uploadPhoto`, `setPhotoMeta`, `setCover`, `reorderGallery`, `removePhoto`, `listPhotos`, `readVariantForUser` | `requireRole` |
| `draftExport`, `publishedExport`, `qrDownload`, `archivePlan`, `prepareArchiveFile`, `openArchive` | `requireRole` |
| `submitForReview`, `withdrawSubmission`, `unpublish`, `republish`, `resubmitVersion`, `listVersions`, `changeSlug`, `createReviewLink`, `revokeReviewLinks` | `requireRole` |

## 2. Signed in, consent not required

| Surface | Reason |
|---|---|
| `/welcome`, `consentAction` | This is where consent is given |
| `/settings`, `updateNameAction`, `signOutOthersAction`, `deleteAccountAction` (services `updateName`, `signOutOtherSessions`, `requestDeletion`) | A person who refuses must still be able to see their account and leave |
| `/settings/restore`, `restoreAccountAction` (`restoreAccount`) | Undoes a deletion. The next page asks for consent if it is missing |
| `recordConsents` | Stores the consent itself |

## 3. Admins: consent not required

| Surface | Guard instead |
|---|---|
| Pages `/admin`, `/admin/audit`, `/admin/reports`, `/admin/review/[id]`, `/admin/system`; route `/admin/media/[assetId]/[width]` | Listed admin, two-step verification, a check at most 12 hours old |
| `/admin/verify`, `confirmEnrolmentAction`, `stepUpAction` | Listed admin; this is the two-step check |
| Actions `approveAction`, `rejectAction`, `takeDownAction`, `liftTakedownAction`, `holdMediaAction`, `resolveReportAction`, `legalHoldAction` | The same, a request limit and an audit entry. A takedown needs a fresh code |
| Services `approve`, `reject`, `takeDown`, `restoreFromTakedown`, `holdMedia`, `setLegalHold`, `resolveReport` | `requireEnrolledAdmin` |

**Reason:** admins act for the operator, not as customers. A customer's Terms do not describe their duties, and a
new version of the Terms must not stop an urgent takedown. An admin who also makes invitations consents for
that like anyone else. **Open: C-1.**

## 4. Family review link: consent not required

| Surface | Guard instead |
|---|---|
| `/review/[token]`, `/review/[token]/media/[assetId]/[width]` (service `resolveReviewToken`) | Signed link, 30 days, read-only, not indexed; the owner can switch all links off |

**Reason:** relatives look without an account (D25, D48), so there is no person to attach a consent to. The page
stores nothing about them. The owner, who has consented, decides who gets the link. **Open: C-2.**

**Fixed here (F-6):** the link kept working after a takedown and after the owner asked to delete the account. It now
ends in both cases, as it already did when the invitation was deleted.

## 5. Guests and the public: consent not required

| Surface | What is processed |
|---|---|
| `/i/[slug]`, `/i/[slug]/[lang]`, `/i/[slug]/cal/[eventId]`, `/m/[...key]`, `/g/[file]` (service `resolveGuest`) | Shows an approved invitation. No account, no cookie |
| `/api/beacon` (`recordStat`) | Daily totals per invitation: views, sessions, shares. Nothing about a person is stored; the address is used only for a request limit, in keyed form |
| `/report/[slug]`, `reportAction` (`createReport`) | The report, and an email address **if the person gives one**. **Open: C-3** |
| `/`, `/create`, `/privacy`, `/terms` | Public pages. The try-out draft stays in the visitor's browser until they sign in, consent and save it |
| `/sign-in`, `/api/auth/[...all]` | The email address, before any consent, to send the code. **Open: C-4** |

**Reason:** an invitation must open for anyone who has the link, and nothing personal is collected by opening it.

## 6. Machines

`/api/cron/[job]` (secret), `/api/health`, `/api/ready`, `/api/csp-report` (nothing stored), and `/dev/outbox` (local
development only) handle no person's request. `blobUploadCompleted`, `finalizeUpload`, `renderOg`, `storedExport`,
`liveVersion`, `ogImageUrl`, `dropExportsWithPhoto`, `loadCelebration`, `readVariant`, `processImage`,
`replaySlugChange`, `applyTakedown`, `liftTakedown` and `applyDeletionRequest` are called only from behind
the checks above.

## 7. Decisions needed from the product owner

Nothing was changed for these. "Now" is what the product does today.

| # | Question | Now | Recommendation |
|---|---|---|---|
| **C-1** ⚖️ | Must admins accept something before they see customers' invitations? | No | Not the customer Terms. A confidentiality agreement outside the product, before the first admin starts |
| **C-2** ⚖️ | Should a review link show relatives a privacy notice? It can show unpublished names, addresses and photos | No notice, no link to one | Add a link to the Privacy notice on the review page. No consent step |
| **C-3** ⚖️ | Does the report form need a notice next to the optional email field? | No | One sentence on use and storage time, worded by counsel |
| **C-4** ⚖️ | Is it enough that the notices are accepted after the email address was used to send the code? | Yes | Ask counsel; a link to the Privacy notice under the email field would cover it |
| **C-5** | When the notices change, should pages that are already live stay up until the owner accepts the new version? | They stay up; the owner cannot edit or download until then | Keep: guests should not lose an invitation because of a text change |
| **C-6** ⚖️ | People named or pictured who are not users: is the owner's publishing statement enough? | Yes, by statement | Counsel; already open in OPEN-QUESTIONS-AND-RISKS |
