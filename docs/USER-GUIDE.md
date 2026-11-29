# Using CAS FieldOps

Create an account on your private installation, then add a project in Workspace. Add tasks under each section, a target quantity, unit, and an approved hours-per-unit standard if earned-hour reporting is needed. Quoted project field hours and PM hours stay separate. A task's dates become its original baseline; forecast holds never change those dates.

## Materials through installation

1. Add catalog parts, exact manufacturer aliases, suppliers, and storage locations. Units are explicit: `ea`, `ft`, `m`, `box`, `roll`, `hr`. There is no implicit box-to-each conversion; normalize or reconcile source quantities before import.
2. Add BOM requirements or upload CSV/XLSX/JSON from Materials. Review column mappings, exact part match, task IDs, duplicate rows and units. Correct errors before committing. A new source revision updates an existing task/part requirement rather than adding it twice.
3. Record RFQs and supplier quotes. Compare landed costs only where part, quantity, unit and currency match. A recorded RFQ does not send an email.
4. Create a PO with one or more lines, submit it, have an administrator approve it, and mark it issued. Supplier acknowledgement, confirmed delivery dates and ARO forecast ranges remain separate. Use Update ETA after issue to record new promises without changing quantities or prices.
5. Receive partial quantities against an issued PO line, at a storage location. Record a packing-slip reference or condition in the note. Inventory → Evidence accepts PDF, PNG or JPEG files. A PO for 100 units received in two receipts of 60 and 40 still totals 100.
6. Reserve stock to a particular project task. Issuing consumes that task's reservation and reduces on-hand stock. Installing consumes issued stock. One physical unit cannot be reserved twice. Available stock can move between locations; reserved stock must first be released.
7. Return available stock to the supplier or use an administrator reversal to correct a transaction. Dependent movements must be reversed first. Never delete ledger rows. Propose and approve a PO amendment for quantity/cost changes after issue, or create a linked replacement order.

Materials become Ready only when task requirements are covered by reserved, issued or installed quantities, and the task has no release/hold constraint. The project staging buffer (two days by default) is used for late-delivery risk. Missing acknowledgement dates never produce invented ETAs. Approved substitutions must use matching units and cannot reuse a replacement requirement twice on one task.

## Planning people

Add synthetic or appropriately authorized staff records in People & crews. Record trade, crew name, daily capacity and skills with expiration dates. Payroll rates are maintained separately in the restricted Operations center financial screen. Holidays belong to each project's calendar; leave belongs to the person.

Use Resource board to select a week and assign a worker, task, start hour and planned hours. Check Preview capacity & skills before saving. The server also checks on save, including assignments on other projects. Dragging is an alternative to Edit; touch users can tap and edit. Capacity or certification overrides require an explicit manager justification. Current conflicts are recomputed when the workspace refreshes, including new leave or changed calendars.

Date-only planning uses calendar dates rather than elapsed 24-hour intervals, avoiding DST changes to daily capacity. Split shifts crossing midnight into dated entries. An assignment with an override remains a warning for review, not proof that the person can perform conflicting work.

## Time and production

Time follows Draft → Submitted → Approved/Rejected → Locked. A rejected entry can be edited and resubmitted. A locked entry needs a correction request; a manager reopens it with a reason. Until reopened, a pending correction retains the previously approved actual hours. Once reopened, those hours stop contributing until reapproved. Overlapping worker time windows are rejected.

Workers can enter only their own time against assigned projects. Foremen and managers can enter time within their project access; foremen use assigned staff records. PM/admin accounts review time. Enable “Separate request and approval” in Workspace after creating a second approver when your policy requires different requesters and approvers.

Daily production is separately submitted and approved. Approved installed quantity contributes to that task only. Earned hours equal approved installed quantity × approved task unit standard. Physical inventory installation and measured production are distinct transactions; neither silently creates the other. Reconcile the two in your closeout process.

Forecasts show planned, actual, earned and explicitly reforecast remaining hours. Remaining is never guessed as budget minus actual. The scenario calculator changes no saved records. Operations center scenarios include recorded material/site/calendar/dependency/equipment constraints and modeled daily overtime premiums. Named-worker capacity still requires assignment validation; a scenario is not an approved schedule.

## Reports, access and evidence

Use the project filter, then a section filter in Reports. XLSX includes scoped task/labor and material reports; CSV is a labor report; JSON is the versioned integration export. Use Print / PDF for a scoped report or a PO preview. Exports respect role filtering. Audit is project-filtered for PMs and organization-wide for administrators, limited to the most recent 500 events in the UI; the database retains the full trail and record revisions.

Admin and Purchasing can see supplier prices/documents. PM and Foreman receive redacted POs. Worker views show their own assignments/time and assigned-project work. Viewer/GC sees high-level readiness and production, without staff identity, time, or supplier prices. Non-admin accounts need explicit project grants; viewers see only explicitly published summaries.

Attach photos and PDFs from Inventory → Evidence, PO → View, and Timesheets → Evidence. Downloads require an authorized session and matching tenant. Uploads do not send documents to outside services. Files are limited to 5 MB and stored in the same SQLite backup as the records.

Enabled assignment dispatch sends in-app notices to linked worker accounts. No supplier email, GPS, external payroll transmission, paid AI or live Bidlark integration is connected.

## Operations center (0.2)

Use the project selector, then **Operations center** for the expanded workflows.

1. **Purchases:** create shortage RFQs; record and approve quote tiers; create a draft PO from the selected quote. Issued PO changes use **Propose amendment**, then an authorized approval. Split shipments allocate quantities against existing PO lines; mark shipment progress separately from receiving accepted inventory. Returns can support bounded, approved credits. Replacement POs preserve their original reference.
2. **Inventory & assets:** scan/paste an exact catalog barcode, QR value, part number, alias or serial. Register each serialized unit against an accepted receipt. Use **Move unit** to reserve, issue, install, transfer or return it; bulk movement cannot consume registered serials. Report damage as a proposal, then approve it. Receive damaged/quarantined goods with their condition selected; they remain unavailable until an **inspect** movement releases accepted units. A damaged return removes quarantined units without affecting usable stock.
3. **Crew & schedule:** create shift calendars with paid capacity, breaks, working weekdays, holidays and overtime policy. Templates specify trade and role/certification counts. Choose actual workers to build a crew. Date-range staffing skips non-working dates, previews conflicts, and saves the whole range atomically. Equipment and dependency constraints also participate in conflicts. Scenarios compare crews of 2, 4 and 6 using an approved remaining-hours forecast; unresolved constraints leave finish unconfirmed. Leveling previews changes, requires explicit apply, and supports undo unless a later edit would be overwritten. Schedule revisions explicitly distinguish forecast changes from approved baseline revisions.
4. **Field work:** start/stop a timer into a draft timecard, record a check-in, read work instructions/permits/dependencies and acknowledge dispatch. Linked worker accounts review bulk-entered time before PM approval. Use job codes for payroll-ready time. Evidence supports photos and PDFs. Approved production corrections retain the original revision and change earned hours only on approval.
5. **Detailed reports:** select project/section/dates, run the report and choose a table. Download CSV, XLSX, JSON or PDF. Scope notes distinguish period measures from cumulative inventory/forecast balances and project-wide orders from task/section measures. Payroll requires an explicit grant, the export checkbox, approved coded time and effective rates; pending corrections block export.
6. **Access & data:** administrators grant projects to non-admin accounts. A worker also inherits access from active assignments. Publish a project summary explicitly before granting a viewer access to visible progress. Payroll permission is separate, even for administrators. Enable in-app dispatch here and retry failed events when appropriate. Preview retention candidates before typing **DELETE ATTACHMENTS**; operational audit and records remain intact. Export organization JSON for data portability and use the backup command for full recovery including attachment files.

An existing 0.1 installation retains all records. After upgrading, grant projects to PM, purchasing, foreman and viewer accounts; publish viewer summaries explicitly. No financial permissions are granted automatically. A worker without a linked account can have manager-reviewed time; linked workers must review their own submissions.

Never put sensitive payroll values into general notes. Use the restricted rate screen. Use reviewed unit conversions only when a source quantity/package definition is known; select its conversion ID in the import mapping/source and review the normalized quantity. Existing required quantities are revised rather than accumulated.

## Expanded standalone workflows (0.3)

**Materials and procurement.** Materials provides the complete searchable grid with project/section/supplier/PO/task/status/need-by/risk filters, readiness blockers, and per-part transaction/document history. Procurement shows all lifecycle stages without forcing returned/backordered/cancelled lines into a single sequence. In Operations center → Purchases, compare quotes using the same quantity, unit and currency; a mismatched or expired quote cannot be treated as comparable. Approve alternatives before selecting them. Selecting an approved quote creates a draft PO with its own approval process.

**Source imports.** Use Operations center → Source imports to upload CSV, XLSX or JSON, map columns, correct missing units/manufacturer/task identities, and review errors before applying. External PO imports require stable source-line IDs and source revisions. Existing issued orders produce amendment proposals. Estimate imports retain source estimate ID/version/hash and require budget review; field and PM budgets remain distinct. Allocate hours explicitly to tasks; unused project budget stays unassigned. PO-line `taskId` is optional and controls section cost/delivery reporting; do not assign a shared purchase arbitrarily to one section. Split it into explicit lines when allocations are known.

**Gantt, crews and field work.** Project Gantt displays approved baseline/forecast dates, production progress, dependencies and material holds from shared task records. Its review branches require explicit schedule approval. Crew & schedule supports dated membership, mobilization/demobilization, crew calendars and capacity heatmaps. A worker's effective capacity respects both their own and their crew's calendar. Paid breaks remain in paid capacity; unpaid breaks reduce it. Historical entries retain their recorded crew. Field work combines draft time with submitted installed quantities, displays planned quantities/material checklists, and lets workers request availability changes if the project allows them. Manager approval is still required for actual hours and earned production.

**Private pricing and labor rates.** An administrator grants customer pricing and payroll separately in Access & data. Admin/PM/finance roles can receive these grants; the role alone does not grant access. Private customer pricing supports explicit sell prices or a markup on a private cost basis, revision history, approval and export. Editing an approved price creates a new draft. Rates have effective dates and a private revision history. General operational exports omit these financial tables; use the dedicated private export or a complete database backup.

**Approved suppliers.** Create a vendor account linked to one supplier and grant specific projects. The supplier signs into a restricted portal for recorded RFQs, its own quotes, issued POs, acknowledged dates, split shipments and confirmations. Sharing a document requires the vendor-visible checkbox; internal attachments remain private. Supplier actions do not issue purchases, approve alternates, receive stock or send email.

**Offline field kit.** On a production build served over HTTPS (or localhost), open Offline field kit and explicitly enable offline support. Create a separate passphrase of at least 12 characters, refresh assigned work while online, then lock the kit. After disconnecting, reopen `#offline`, unlock, and save time/quantity/check-in drafts with optional photos/PDFs. Reconnect and sync while signed into the same account/workspace. Changed task or assignment versions produce a review conflict showing old/new context; accept the current package only after reviewing it. Failed evidence remains retryable without duplicating the server entry. Device drafts are encrypted; financial data is not cached. Lock before sharing a device and erase the kit when retiring it. Lost passphrases cannot recover unsynced drafts. For time entries, set the actual start time and select a job cost code for the assigned project and labor type. Separate shifts can use separate codes; each entry must end within its work date. The queue shows start time and code, and **Correct draft** can change either before sync. Leave a code blank only when it will be reviewed before payroll export. Refresh assigned work online after upgrading to cache available codes; existing encrypted drafts still open. Server approval, overlap checks and cost-code validation apply when syncing.

**Workspaces and community mode.** Access & data lets administrators create a separate organization, add an existing account as a member, and transfer ownership. New accounts are created in Workspace. The sidebar switches the current session's organization; records and grants stay separate. Deactivating membership revokes access to that organization. Community mode is the default: both modules are included without billing or application-enforced quotas.

**Optional hosted billing.** The installation operator can set `FIELDOPS_COMMERCIAL=true`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and one or more of `STRIPE_PRICE_MATERIALS`, `STRIPE_PRICE_MANPOWER`, `STRIPE_PRICE_BOTH`. Use HTTPS `APP_ORIGIN` and the correct `BASE_PATH`. Configure subscription lifecycle events to `/api/billing/webhook` under that base path. `FIELDOPS_PLAN_PROJECTS`, `FIELDOPS_PLAN_MEMBERS` and `FIELDOPS_PLAN_STORAGE_MB` default to 100, 100 and 5000 and must be positive integers. Workspace owners can review checkout or open the provider's billing portal. Payment terms are shown by Stripe; no local redirect activates access. Verified subscription events control active/trialing access and inactive states retain read/export access. These integration paths have been tested with simulated provider responses; configure a provider test account and validate its checkout/webhook setup before accepting payments. See Stripe's [Checkout API](https://docs.stripe.com/api/checkout/sessions/create) and [subscription webhooks](https://docs.stripe.com/billing/subscriptions/webhooks).

**Optional event adapters.** Access & data → Typed event adapters configures an HTTPS URL, supported event types, and a signing-secret environment-variable name such as `FIELDOPS_WEBHOOK_SCHEDULE`. The operator must set that variable to at least 32 characters and add the hostname to comma-separated `FIELDOPS_WEBHOOK_ALLOWED_HOSTS`. Enabling starts with future events. Each delivery includes `X-FieldOps-Event`, `X-FieldOps-Timestamp`, and `X-FieldOps-Signature: sha256=<hex>`; verify HMAC-SHA256 over `timestamp + '.' + rawBody`, reject stale timestamps, and deduplicate event IDs. Failed delivery backs off and becomes a retryable dead letter after five attempts. Read events as notifications and reconcile authoritative records using reviewed stable IDs. No live Bidlark destination is configured.

### Connection recovery

If startup cannot reach FieldOps, use **Retry connection**, or open the saved offline field kit if it was prepared on this device. If a workspace refresh fails, the current view stays visible with a warning that it contains previously loaded data. Use **Retry refresh** after reconnecting. An expired or revoked session returns to sign-in.

Offline preparation reports success only after the app files are available. If preparation fails or times out, reconnect and retry; your previously saved encrypted kit remains. A failed app upgrade or temporary server error falls back to the last complete cached shell. A first-time installation still requires a working connection.

### Offline work in more than one tab

If another tab has changed the encrypted kit, FieldOps blocks a stale save and offers **Reload saved kit**. Reload, review the entry, and save again. New-entry fields and selected photos stay on screen; reopen draft corrections and work-package reviews against the current saved records. Locking the kit clears unsaved form text and selected photos, while saved encrypted drafts remain.

After an upgrade, reload all FieldOps tabs before continuing offline work so every tab runs the current protection.

### Updating without losing offline work

From 0.3.6 onward, an open tab checks the published app version on reconnect, focus and once a minute while visible. When another version is available, save your work, choose **Prepare update**, then **Reload this tab**. Preparation verifies the complete cached version for devices using the offline kit. Failure leaves the current tab and saved kit available. Updates never reload other tabs automatically.

The offline update action is disabled while an entry has unsaved changes, a correction/review is open or an operation is running. Save the entry and finish or cancel the review first. Saved encrypted drafts do not need to be synced before updating. Reload locks the kit; unlock with the same passphrase, reconnect and sync normally. Online forms must be saved before choosing reload; the update notice warns about unsaved online changes.

The first upgrade from 0.3.5 or earlier still requires manually saving work and reloading each tab, because those versions have no update notice. If the desktop sidebar covers the notice in 0.3.6 or the initial 0.3.7 build, save work and manually reload once; 0.3.8 places it inside the workspace layout. A browser close/reload warning also protects unsaved offline work in 0.3.6 where the browser supports it. No data or passphrases are placed in the app shell cache.

### Import resource limits

CSV/XLSX imports accept files encoded in fewer than 12 million base64 characters and at most 5000 data rows on the first sheet. XLSX archives may contain at most 1000 parts, with at most 8 MiB expanded content per part and 32 MiB combined. Actual decompressed bytes are checked; compressed file size alone is not trusted. Remove embedded media or split a workbook when it exceeds these bounds.

Two import parsers can run concurrently per server. Each runs in a worker thread with a 128 MiB old-generation / 16 MiB young-generation JavaScript heap budget and a 15-second deadline. Those are parser heap limits, not total server memory guarantees. A busy parser returns a retry message; failed or oversized workbooks leave the original records unchanged. After reducing or correcting a file, retry the same preview and review its mappings normally.
