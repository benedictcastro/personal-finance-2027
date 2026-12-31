# Personal Finance 2027 · v2.4 technical specification

## 1. Platform and data model

This personal PHP ledger uses React, TypeScript and Vite. It runs from static files at the same GitHub Pages subpath. The service worker precaches only the generated static file list. Its cache identifier includes the worker and content hashes. The original relative base, manifest, installation scope and encrypted storage key remain unchanged. No service worker accesses the owner vault.

Schema 4 adds recurrence choices, optional pairs of payment days, reminder flags, notes and schedule boundaries to schema 3. Arrays hold recurring templates, named credit and lending schedules, notes, categories and transaction templates. Wallets keep their immutable ID and name. Metadata controls theme, local icon, group, annual rate and label. Array position controls order. Settings retain dashboard order, visibility, list preference, grouping and sync attempt history. Entries optionally refer to an operation, predecessor, refund, custom category or named schedule. Statements, audit, evidence and batches still use their original IDs. See [the migration contract](MIGRATION.md).

## 2. Interaction and compute

The main destinations are Home, Wallet, Plan and History. Add is a separate action. Settings is reachable from Home and Wallet. Native modal dialogs accept Escape and a labeled close button. System theme, large text, motion preferences, safe-area offsets, 44 px targets and visible keyboard focus are supported. Local CSS renders the charts. Wallet cards use local bank marks, a cash symbol or private user-provided images. The fictional demo lives only in memory.

Currency arithmetic uses safe integer centavos. Event and posting dates are distinct. Date-only operations use calendar arithmetic on Manila dates. Home keeps current cash separate from the selected month's income and expenses. History pages in groups of 50, preserving filters while transaction sheets open. Search and charts derive from posted journal lines. Category summaries count just the matching split. Journal exports retain all legs and reversal lines.

The local sentence grammar recognizes a fixed activity, amount and wallet, or a transfer with an optional fee. It requires explicit review and commit. Receipt images remain attachments. No remote extraction is attempted.

## 3. Automation and data source contract
### 3.1 Institution support
| Account | Primary evidence | Fallback | Status before validation |
|---|---|---|---|
| MariBank | Official downloaded statement | Accessible email/notification/SMS, generic import | Format and alerts unverified |
| GCash | Requested transaction history PDF (may be password-protected) | Eligible receipt/alerts | Format and alerts unverified |
| GoTyme | Official statement/history available to user | Eligible receipt/alerts | Format and alerts unverified |
| Metrobank | Enrolled eSOA or downloaded transaction history | Payroll alerts/email/SMS | Format and alerts unverified |
| Physical cash | User cash entry/count | Shortcut | Manual by nature |
No direct API is presumed; an approved free API may be added later via a read-only adapter only after verification. Bank-specific adapters must support actual format variants only after redacted sample tests. A generic CSV/XLSX mapper and PDF text preview must always remain available. No automation for requesting statements unless a bank explicitly offers a suitable authorized API.

### 3.2 Default free path: Gmail foreground sync
Use Google Identity Services browser token model, Gmail REST API `gmail.readonly`, explicit consent, exact allowed HTTPS origin, no client secret in frontend. Read only configured financial queries and approved sender/label patterns; permission itself is broader than filters. Provide Connect, Sync now, automatic sync on open/resume when token is valid, and reconnect guidance. No access token persistence, no access to OTP content for authentication, no sending/deleting/marking mail. Avoid reading unrelated message bodies; use bounded searches, pagination, overlapping lookback, source IDs, history cursor where suitable, retries with backoff, quota handling and full rescan on stale cursor. Process MIME, base64url attachments, plaintext/HTML sanitization; never execute HTML. Ignore OTP/password-reset/promotions/failed transactions, and only parse eligible content. Verify sender identity as far as available; never rely on display name alone. Learn sender/format only with explicit owner approval. Show last successful sync and errors. OAuth restricted-scope/personal-use/test-mode setup must be documented; reauthorization may be required, particularly if Google project stays in Testing. No attempt to bypass verification or consent. ChatGPT's Gmail connection is independent.

### 3.3 Optional background collection
Provide owner-run Apps Script using Advanced Gmail service with explicit readonly scope, owner-controlled Drive capture file (minimal scope justified), bounded time trigger e.g. 30 min, lock, cursor, dedup, retry and diagnostics. Prefer a private, bounded queue or rolling files with stable source IDs and expiry/retention policy; do not silently discard unimported records. Do not store entire emails or raw statements unless opted in; encrypted PDF attachments remain locked for local processing. No public Drive link, anonymous web app or shared token. For automatic PWA retrieval, use authenticated Google Drive API with user-selected file via Picker and `drive.file` if applicable; verify access, origin, file IDs and renewal in real deployment. If private retrieval is unsupported, mark it unavailable and offer manual file import or foreground Gmail. Scheduled collection runs independently of the phone; local ledger updates on foreground sync after unlock. Do not promise PWA background tasks when closed. Expose pause/revoke and purge options. Keep optional collector off by default until authorization and smoke test pass.

### 3.4 iOS Shortcuts
Provide step-by-step Shortcuts automation guides for app notification trigger where present, message/email triggers where supported, and manual Share Sheet/Files fallback. Confirm actual notification title/body fields and locked-device execution for each bank; filters alone do not prove the payload is available. Use only a private supported delivery path: e.g. a user-approved Shortcut sending a narrowly formatted capture to the owner's own Gmail if unattended send is supported and explicitly enabled, or Files capture for manual import. Test before marking enabled; never create an anonymous webhook or pretend local PWA IndexedDB is accessible. Reject secrets/OTP, strip unnecessary text, use deterministic source IDs, timestamp and bank hint. Shortcut for cash recording opens app or creates private import record; avoid sensitive URL query strings, use no plaintext bank details in URLs. No automatic capture of physical cash.

### 3.5 Source schema and sync status
Normalized evidence: sourceId, sourceType, institution, accountId, externalReference?, eventDate/time?, postingDate?, amountMinor?, direction?, description?, currency, status, observedAt, contentHash, importBatchId?, parserVersion. Retain minimal original evidence and source lineage; ambiguous/missing fields go to Review, never guess. Source state: received, parsed, needs_review, linked, rejected. Integration state: not configured, awaiting permission, connected, partial, needs reconnect, failed, disabled. Per wallet show recorded balance, last verified balance/date, coverage range, pending count; no fabricated live status. Idempotent updates across email/SMS/PDF and retries.

## 4. Finance features
- Wallet management: opening balance/date, balance history, account/subaccount types, archive, statement verification, separate available and reserved amounts. Avoid double-counting GoTyme savings pockets and parent balances. No delete with orphaned ledger entries.
- Transactions: income, expense, own transfer, refund, cashback, loan received/repaid, receivables/collections, investment, adjustments, reversals. Fields: id, type, account, destination?, amountMinor, currency, event/posting date, category, merchant, reference, source IDs, status, reconcile status, audit timestamps. Quick entry, edit, split, search, filters, undo via reversals, optional receipt.
- Salary: Metrobank default, configurable pay schedule, verified payroll description rules, expected vs actual, bonus/allowance/reimbursement, net vs gross distinction. No assumed payroll amount. Suggested virtual allocations only, never bank transfer.
- Bills: configurable rent, electricity, water, internet, mobile, subscriptions, gym and others. Track provider, period, due date, amount, paid/partial/overdue, linked transaction(s). Detect billing emails and payment matches with review if ambiguous. Schedule/forecast does not post expenses. Default cash-basis bills; optional accrual uses liability then payment clearance without double expense. In-app reminders; optional iOS Reminders/Shortcuts only after setup and test.
- Budgets: optional monthly/payday/weekly/category limits; spent/remaining and alerts. Savings goals use virtual reservations and optional linked wallet, not extra assets. Prevent double-reserving same funds. Debt and receivables optional, principal/interest split.
- Reports cover income, expense, surplus, net cash flow, net worth, spending categories, safe-to-spend, upcoming bills, period filters. Advanced reports behind disclosure: balance sheet, income/expense, cash flow, trial balance, journal, reconciliation, budget vs actual, debt, savings and forecasts. Excel/CSV exports compatible with Excel LTSC 2021; PDF report optional via print; no external service. JSON encrypted backup and explicit plaintext export warning.

## 5. Accounting and data integrity
Integer centavos only, validated safe integer bounds, PHP default, explicit local date handling. Every finalized journal entry balances; transaction and journal commit atomically. Accounts: cash/bank assets, receivables, investments, transfer clearing, liabilities (loans/cards/bills), equity/opening net worth, salary/interest/other income, expense categories. Internal accounting invisible by default.

| Event | Debit | Credit |
|---|---|---|
| Salary/interest | Receiving wallet | Salary/interest income |
| Purchase | Expense | Wallet or credit card liability |
| Own account transfer | Destination wallet | Source wallet |
| ATM withdrawal | Cash on hand | Bank |
| Fee | Bank charges | Wallet |
| Refund | Wallet | Original expense (or reviewed alternative) |
| Loan proceeds | Wallet | Loan liability |
| Principal repayment | Liability | Wallet |
| Interest payment | Interest expense | Wallet |
| Money lent | Receivable | Wallet |
| Collection | Wallet | Receivable |
| Opening asset | Wallet | Opening equity |

Unmatched explicit own-transfer outflow may use transfers-in-transit clearing and be settled when matching inflow arrives. Unknown direction/ownership is not auto-posted as income/expense; review first or use separately disclosed clearing. Match unique reference/account/date/amount with configurable timing window and fees; same-amount multiple candidates require review. Reconcile source priority official statement > receipt > alert > estimated manual entry, but preserve manually confirmed decisions and request review of conflicts. Do not double post overlapping sources or files. Use source-specific unique IDs, content hashes and conservative candidate scoring; never collapse genuine repeated purchases based on date/amount alone. Corrections use reversals/reposts or explicitly audited revisions; reconciled periods must reopen explicitly. Never force balance by silently posting adjustments.

Balance = opening + posted inflow − posted outflow. Recorded cash = sum owned cash accounts; exclude double-counted parent balances; disclose transfers-in-transit separately. Net worth = assets − liabilities. Surplus = income − expenses. Savings rate = surplus / income when income > 0 else N/A. Budget remaining = budget − eligible actual. Safe-to-spend = liquid available funds − distinct reserved funds − uncovered due obligations (no duplicate deduction; negative value allowed). Reconciliation difference = verified actual balance − ledger balance as of same date. Separate expected/unposted from actual and provisional from reconciled; show no statement balance if not provided.

## 6. Imports, review and reconciliation
PDF.js locally, password supplied per import and discarded, worker extraction; no third-party OCR or statement uploads by default. If scanned/unrecognized, offer manual/generic mapping and safe reject. CSV/XLSX parser, encoding/date/decimal/column mapper, preview, count and sum controls, explicit source account/period, optional opening/closing balances, check extracted control totals where present. Preserve original dates/reference, classify failed/reversed records correctly. Transaction preview before unsupported format commit; auto-post only validated known rules. Import batch is atomic or resumable with documented checkpoints, idempotent and reversible. Show progress and allow cancel without partial unintended postings.
Review inbox groups unknown category, ambiguous duplicates, unmatched transfers, missing/invalid values, format change, reconciliation differences. Simple actions: approve, edit, match, skip, reverse. One actionable count on Home. Bank statement balances and cash counts reconciled at same date; retain coverage gaps and audit trail. No forced zero discrepancy. Statement source evidence and journal remain linked.

## 7. Architecture and safety

- A single nonextractable AES-GCM session key protects the entire JSON snapshot. An independently random IV is used on every seal. Validate an authenticated snapshot before accepting a restore. A read/write transaction compares the current IV against the expected revision and reads back the entire new envelope before commit. A failed transaction leaves the old value in place. Use the pre-unlock download for a recovery copy. See [Security](SECURITY.md).
- Files are parsed in dedicated local workers. Large previews and snapshot validation, encryption and decryption use a separate records worker. The worker has no storage authority. Commit requires the preview revision to match the current audit length. Only the foreground app publishes a new encrypted snapshot. Device memory and browser quotas remain practical limits.
- Matching checks source identity, reference, direction, amount, wallet and time window. Compatible own-account pairs with delayed posting dates generate two linked evidence legs through clearing. Same-day pairs form one transfer. Independent fees remain expenses. Ambiguity stays in review. Gmail attempts persist separately from success. A partial response never advances the last-success cursor.
- A schedule generates finite date-keyed occurrences when created, resumed and checked on unlock. Fixed schedules generate up to 600 dates. An open-ended schedule keeps a rolling 12-month horizon. An automatic extension that meets an overlapping bill or payday stops before the conflict and marks it for review. Daily and weekly use UTC calendar offsets on Manila date strings. Twice-monthly uses two ordered month days, clamped to distinct available days. A month offset always applies to the original anchor. Skips retain keys. Generating reminders never posts real transactions. An explicit accrual and its linked clearances still use the original journal policy.
- Legacy loan estimates, cards and receivables derive issued, repaid and open principal from linked entries. A full card purchase recognizes expense once. Scheduled principal uses oldest-first repayment coverage. Due forecasts include any expected fee and interest per open installment. No actual interest is invented. Legacy unallocated transactions stay in the aggregate trial balance.
- Available funds subtract active reserves and due obligations from current cash. Projected liquid funds add only outstanding scheduled salary and subtract due obligations. Keep reservations independent of bills and avoid duplicate planning across modules. Investments are held at cost. Historical stocks use the closing posting date. Goal snapshots are labeled current.

## 8. Loan contracts and journal controls

Schema 5 extends an existing debt with an optional structured contract. See `src/loanSchema.ts` for the persisted shape, `src/loans.ts` for scheduling and posting, and `src/domain.ts` for migration and double-entry validation. The account ID remains stable. The original terms of a converted schedule remain in legacyTerms. Contract rows have UUIDs and ISO dates. Their position gives the installment number. Payments store independent IDs, component allocations by row ID and ledger IDs. Status, payment dates, paid and remaining amounts are derived from active allocations. Superseded tails retain their previous rows, starting position, timestamp and agreement reference. A summary is a single undated allocation.

| Event | Debit | Credit | Effect on liquid funds |
| --- | --- | --- | --- |
| Unconfirmed plan or schedule revision | None | None | None |
| Existing balance | Opening equity | Loans | None |
| Gross proceeds | Receiving wallet | Loans | Increase |
| Withheld or separately paid fee | Expense / Bank charges | Receiving or fee wallet | Decrease |
| Principal payment | Loans | Repayment wallet | Decrease |
| Interest payment | Expense / Interest | Repayment wallet | Decrease |
| Scheduled fee paid | Expense / Bank charges | Repayment wallet | Decrease |
| Prior payment or exact ledger match | None | None | None |

Opening liability equals original principal less validated pre-opening principal. An opening journal carries the default wallet identifier for context but posts no wallet line. A matched original receipt and opening recognition are mutually exclusive. Payments from ledger opening onward must post or match actual ledger entries. One payment may own several entries. Each active entry can be claimed only once. Noncash openings are excluded from wallet movements and cash-flow totals. Reversal reopens evidence. Split corrections point to the previous transaction. All changes and associated audit events commit together on a validated encrypted draft.

The schedule uses integer PHP centavos. A flat rate is expressed in basis points for the whole term. Interest is rounded half up using integer arithmetic. Regular totals and charge components are rounded down, with residual centavos settled in the final installment. Monthly anchors are calculated from the first date. Explicit month-end schedules use the day before the following month. Paired dates clamp to two distinct days. Calendar comparisons use Manila day strings.

Forecast, safe-to-spend and payday planning share unpaid components from funded contracts. A covered duplicate bill is explicitly marked skipped and linked to its contract. An imported debit for the sum of payment legs or a net withheld receipt is held for review. Reconciliation still requires human confirmation. Actual income excludes borrowings. Loan cost reports show allocated interest and fees including confirmed history, while period expenses include only posted lines.

## 9. Verification

See [QA_REPORT.md](QA_REPORT.md) for reproducible checks and remaining physical-device and integration gates.
