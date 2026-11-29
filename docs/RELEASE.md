# CAS FieldOps release history

## 0.3.8 — desktop update activation correction

November 29, 2026 (America/Denver). Includes the security repairs below. A distinct version ensures tabs on the initial 0.3.7 security build detect the corrected UI rather than treating a rebuilt bundle as already current.

The final desktop check also found that the fixed sidebar covered an update button mounted outside the workspace layout. The notice now belongs to the workspace main region, with active operations and record dialogs blocking activation. A staged browser upgrade verified that both preparation and explicit reload were clickable and loaded the next fixture version. Offline-kit placement and encrypted-draft protection are unchanged. Tabs still running 0.3.6 or the initial 0.3.7 build may require one manual reload after saving work to receive this layout correction.

Application source `61b719f04ae3d3c4f0fd0301e6976d57e5adbf2a` passed [GitHub CI](https://github.com/ExJtac/Fieldops/actions/runs/46239754001), including all 86 tests and the production build. Fresh production-only staging verified the worker dependencies, normal CSV decoding, startup, read-only enforcement and malformed-JSON handling before activation at `/home/deploy/cas-fieldops/releases/20261129-v038` and `/var/www/cas-fieldops/releases/20261129-v038`. The existing database was retained; prior releases remain available for rollback.

Live checks verified health and browser version 0.3.8, exact HTML/service-worker/promotion artifacts, security headers, three read-only mutation rejections and generic malformed-JSON responses. The browser loaded the connected workspace without captured console errors. Other hosted services retained their process IDs and active status. Temporary test/build/staging artifacts were kept outside the checkout and removed after verification.

## 0.3.7 — security repairs and adversarial checks

November 29, 2026 (America/Denver). Two weaknesses were reproduced against synthetic installations before repair:

- Malformed anonymous login JSON returned 500 and the body-parser exception placed the supplied password in server logs. It now returns a generic 400 without logging or echoing the request body. Unexpected server errors log only their error type rather than entire exception objects. This was a credential exposure to log readers, not evidence that anonymous visitors could read those logs.
- An authenticated importer could submit an XLSX under 100 KB containing over 16 MiB of expanded padding; the prior parser accepted it without an expansion budget. Actual archive bytes are now streamed through 8 MiB per-part / 32 MiB combined limits before Excel parsing. Import decoding runs in a separate worker thread with bounded JavaScript heap, a 15-second deadline and two process-wide slots. A synthetic 756 KB workbook with a large XML object graph triggered the worker heap limit, returned a controlled 413 and left the main application and subsequent valid imports usable. Import access still requires an authorized account; no anonymous import bypass was found in the tested endpoints.

All 86 tests pass. The new HTTP checks include normal CSV/XLSX import controls and failure recovery, concurrent import admission, malformed archives, anonymous and forged-session access, worker/viewer privilege escalation, unpublished viewer data, cross-tenant record/attachment identifiers, hostile origins and session revocation after password change/logout. Existing supplier, financial, tenant, offline, workflow and export suites remain included. Production dependency audit reports no known advisories; JSZip is now a direct dependency on the already-resolved version for the archive boundary.

Review scope also included session handling, role/project checks, file access, published-viewer projections, webhook authentication/destination restrictions and offline encryption code. Tests and code review do not prove absence of vulnerabilities. No claim of independent penetration testing or security certification is made. No database migration is needed; prior records and encrypted kits retain their formats.

## 0.3.6 — explicit updates that preserve offline work

November 29, 2026 (America/Denver). Previously, an open tab did not advertise newer app files or provide an update handoff. Tabs now check the published shell version on reconnect/focus and once per minute while visible. The version comes from the built HTML, rather than assuming the server package and browser assets were deployed together. **Prepare update** verifies the downloaded cached release for existing offline installations; a separate **Reload this tab** action activates it. Other tabs never reload automatically. Online-only installations remain opted out of service-worker caching.

Offline entry changes, active operations and open corrections/reviews block preparation and reload. A supported browser's close/reload warning also protects that unsaved work. Saved drafts stay encrypted in IndexedDB; no kit write, deletion or passphrase storage is part of updating. Online forms have an explicit save-before-reload notice. Existing transactional multiple-tab draft protections remain unchanged. App/server/footer versions now share package metadata, and build-time HTML advertises the browser version.

All 83 tests pass, including a shipped-service-worker regression for concurrent version acknowledgements, failed asset downloads and offline recovery of the complete new version. A real browser test served two builds in sequence: tab A saved while disconnected, tab B encountered and recovered a stale-kit conflict, and an update notice left tab A's typed note intact with preparation disabled. Saving that note retained all three drafts. Opening a correction disabled the final reload. Tab A updated alone, reloaded/unlocked while disconnected, then reconnected and synced all three drafts. Tab B stayed on the old version until its own explicit update, then recovered all three sync receipts. Server verification found exactly three Draft timecards with the original notes and hours. Browser network overrides were reset and both kits were locked afterward.

First upgrade: users on 0.3.5 or earlier must save and manually reload each tab once; the new notice cannot run retroactively in old JavaScript. No database migration or encrypted-vault format change. Import/export behavior is unchanged; the full suite includes the coded-payroll XLSX workflow.

Application source `77b5d0bb1b4891982276d40fbe4bf519de87e772` passed [GitHub CI](https://github.com/ExJtac/Fieldops/actions/runs/46238083573) with all 83 tests and the production build. Fresh synthetic staging passed before activation at `/home/deploy/cas-fieldops/releases/20261129-v036` and `/var/www/cas-fieldops/releases/20261129-v036`. The database was retained, and v0.3.5 remains available for rollback through the service/scoped Caddy paths.

Live health, HTML version, update bundle, exact worker/promotion artifacts and three read-only mutation routes passed. The browser loaded v0.3.6 without captured console errors. Other hosted services retained their process IDs and active status. Task-owned temporary files were kept outside the checkout and removed after verification.

## 0.3.5 — offline split shifts and job cost codes

November 29, 2026 (America/Denver). Field crews can now enter actual start times and choose job cost codes while disconnected, including separate shift segments on the same assignment. The encrypted kit includes only assigned-project code identifiers, descriptions and labor types, with no rates. The queue displays the recorded start/code; corrections use the same validation as new entries. Only codes matching the assigned project and labor type are offered. Invalid hours, malformed times and shifts crossing midnight are rejected before saving; server validation remains authoritative at sync.

All 82 tests pass, including an authenticated workflow that syncs two coded four-hour segments, retries without duplication, rejects overlaps and wrong-project/labor codes, approves hours and production, and verifies the two exact codes in a payroll XLSX with eight hours and $200 modeled gross. A real disconnected browser reloaded/unlocked the cached shell, saved two drafts, corrected their starts to 08:00 and 13:00, then reconnected and synced both. Server records retained the exact starts, four hours each and distinct codes; both remained Draft pending normal approval. The kit was locked after verification. Existing multiple-tab protection and interrupted-cache upgrade coverage remain in the full suite.

Upgrade: reload all FieldOps tabs and use **Refresh assigned work** while online to cache job cost codes. Existing encrypted kits and drafts remain readable. Uncoded entries remain available for review before payroll export. No database/schema migration is required. Import behavior is unchanged.

Application source `80a4e00029c74e29980d810bc89d500518a5f394` passed [GitHub CI](https://github.com/ExJtac/Fieldops/actions/runs/46237136576), including all 82 tests and the production build. Fresh synthetic staging passed before activation at `/home/deploy/cas-fieldops/releases/20261129-v035` and `/var/www/cas-fieldops/releases/20261129-v035`. The existing database was retained. Previous v0.3.4 installations remain available for rollback by restoring their paths in the FieldOps service and scoped Caddy include.

Live checks passed for health version 0.3.5, the new offline form bundle, exact service-worker/promotion artifacts and read-only rejection of project, inventory and billing-webhook writes. The live browser loaded the connected workspace and displayed v0.3.5 with no captured console errors. Other hosted services retained their process IDs and active status. Only the FieldOps service and its scoped promotion route changed. Temporary test/build/staging artifacts were kept outside the checkout and removed after verification.

## 0.3.4 — protect offline drafts across tabs

November 28, 2026 (America/Denver). Saving or erasing an encrypted kit now checks the previously loaded envelope within the same IndexedDB write transaction. A stale tab cannot overwrite newer drafts, replace a kit created by another tab, erase newer work or resurrect an erased kit. Offline operations coordinate across tabs with Web Locks where supported; the transactional stale-write check remains enforced without Web Locks. Repeated clicks in one tab cannot start overlapping operations.

A clear conflict offers **Reload saved kit**. It preserves the new-entry fields and selected photos so the user can review and save again; existing draft corrections and work-package reviews must be reopened. Locking clears unsaved form text, selected photos and open correction/review state. Existing encrypted kits retain their current format and passphrase.

The prior implementation was reproduced accepting two competing saves while retaining only one draft. Two new IndexedDB regression tests cover competing saves, reload/review, fresh initialization, erase and stale resurrection. The complete suite has 80 passing tests. `fake-indexeddb` is a development-only testing dependency; it is not shipped in the browser or required by the production server. Browser verification used two tabs of a separate synthetic installation: tab A saved, tab B was rejected without losing its typed note, reload/review saved both drafts, and both tabs recovered both records. Lock/unlock cleared unsaved private text while retaining saved encrypted drafts.

Upgrade guidance: reload all existing FieldOps tabs after upgrading so they use the new protection; a tab still running older application code cannot enforce the new checks.

Application source `8041648e3da6fbc814487aebfc1054019bf7de02` passed [GitHub CI](https://github.com/ExJtac/Fieldops/actions/runs/46234925766), including all 80 tests and the production build. Fresh synthetic staging passed before activating `/home/deploy/cas-fieldops/releases/20261128-v034` and `/var/www/cas-fieldops/releases/20261128-v034`. The database and schema were retained. Previous v0.3.3 installations remain available for rollback by restoring their paths in the FieldOps service and scoped Caddy include.

Live verification passed for health version 0.3.4, the new concurrency UI bundle, matching promotion/service-worker artifacts and read-only rejection of project, inventory and billing-webhook writes. The live browser displayed v0.3.4 with no captured console errors. Other hosted services, including Bidlark, retained their process IDs and active status. Temporary test/build/staging artifacts were kept outside the checkout and cleaned up after verification.

## 0.3.3 — connection and offline recovery

November 28, 2026 (America/Denver). Startup errors now show a retry action and access to the saved offline kit. Failed workspace refreshes retain the last loaded view with a clear warning; expired or revoked sessions return to sign-in. Refresh issues one workspace request, and read requests have a bounded timeout. Writes are not automatically retried.

Offline preparation waits for explicit confirmation from the active service worker. New HTML is committed only after its JavaScript, CSS and local fonts are available. Interrupted upgrades, HTTP errors, invalid HTML asset fallbacks and cache-write failures preserve the previous complete shell. Cache lookup is scoped to this installation; operational APIs remain uncached. Existing hashed assets are reused and preparation is bounded to avoid hanging on a broken network.

Two service-worker regression tests reproduce failures on the previous implementation and cover root/subpath hosting, failed downloads, storage quota errors, 503 recovery, successful upgrade and API exclusion. Browser verification on a separate synthetic installation confirmed startup retry, login, retained workspace on 503 and successful refresh recovery, acknowledged kit preparation, and reload/unlock of four cached work packages while the shell endpoint returned 503. A startup regression also verifies that an occupied port produces an error and nonzero exit, instead of a false “running” message. All 78 tests pass. Test artifacts were kept outside the checkout.


Application source `0c2fe0cddfde75698eef3f7a5febc2277146e24b` passed [GitHub CI](https://github.com/ExJtac/Fieldops/actions/runs/46231934771), including all 78 tests and the production build. Fresh synthetic staging passed on an unused loopback port before activation. The active application is `/home/deploy/cas-fieldops/releases/20261128-v033`; the promotion is `/var/www/cas-fieldops/releases/20261128-v033`. The existing database was retained with no schema or customer-data migration. The prior v0.3.2 application and promotion installations remain available for rollback by restoring their paths in the FieldOps service and scoped Caddy include.

Live checks verified health version 0.3.3, the current UI bundle, exact service-worker and promotion artifacts, and read-only rejection of project, inventory and billing-webhook writes. Browser refresh completed successfully with no captured console errors. Other hosted services, including Bidlark, retained their process IDs and active status. Only the FieldOps service and its scoped promotion route were switched.

## 0.3.2 — completed original-document audit

Verified November 26–27, 2026 (America/Denver). This release includes the [0.3.1 workflow repairs](RELEASE-0.3.1.md) and corrects a final shared-substitute allocation case discovered during the same audit.

When a later BOM revision added a requirement for a part already serving as a substitute, the same stock could previously cover both requirements. The new authenticated regression reproduced a false Ready status for ten physical units against twenty required units. Readiness now allocates each physical unit once across approved compatible requirements, including redistributing scarce equivalents when needed. Coverage exposes its source quantities. Fractional and very small quantities also have regression coverage.

All 75 automated tests pass (seven complete new HTTP workflows, five existing HTTP boundary tests and the domain/provider/recovery suites). TypeScript and production builds pass. Dependencies are unchanged from the zero-vulnerability 0.3.1 audit. The [original-document acceptance record](END-TO-END-ACCEPTANCE.md) contains requirement-level coverage, writable browser evidence and provider limits.

The standalone source remains [ExJtac/Fieldops](https://github.com/ExJtac/Fieldops). [Promotion](https://cas-tx.com/Tracking/) and the [synthetic read-only demo](https://cas-tx.com/Tracking/app/) are separate from writable self-hosted installations. Live Bidlark integration remains deferred.

### Deployment verification

Application source `ff47e398b4028b50f64e99785938ff18d8fd127a` passed [GitHub CI](https://github.com/ExJtac/Fieldops/actions/runs/45955135979). The hosted build was installed at `/home/deploy/cas-fieldops/releases/20261126-v032`; its `RELEASE-SOURCE` matches that commit. A consistent pre-upgrade SQLite backup is retained at `/home/deploy/cas-fieldops/data/backups/pre-v032.sqlite`. A separate copy passed staging checks on port 4338 before activation, including read-only enforcement, two projects, four calendars and the synthetic catalog extension.

Only the FieldOps service and its scoped Caddy include changed. Prior configuration is retained at `/var/backups/cas-fieldops/20261126-v032`, and the prior application release remains available. Startup health was checked before the route reload. Other hosted application processes, including Bidlark, retained their existing process IDs and active status.

Live checks passed for version 0.3.2, promotion HTML and assets, application shell, service worker, 28 daily resource-capacity cells, PDF and XLSX exports. Project, inventory and billing-webhook mutations all returned 403 in the public demo. Promotion HTML matched the release artifact. The browser displayed v0.3.2 with no captured console errors; evidence is `images/public-v032.jpg`.
