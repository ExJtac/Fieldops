# CAS FieldOps release history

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
