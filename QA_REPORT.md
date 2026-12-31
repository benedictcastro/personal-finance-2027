# Personal Finance 2027 v2.4 verification

[Mobile views](evidence/v2.4/) · [Loan guide](LOAN_MANAGEMENT.md) · [Release workflow](https://github.com/benedictcastro/personal-finance-2027/actions)

All tests use fictional records, isolated browser storage and local encryption. The suite contains 56 unit tests and 24 browser scenarios repeated in Chromium and WebKit. No personal vault, real loan account, bank API or mailbox is required.

| Area | Checks and expected outcomes |
| --- | --- |
| Loan setup | Opening with no history posts only opening equity against Loans. Dated batch and undated summary give the same liability with no wallet movement. Bad totals, duplicate references and invented summary dates fail. |
| Receipt | An unfunded plan creates no transactions. A ₱400 principal with a ₱25 upfront fee adds ₱375 across wallets and ₱400 of debt, with zero income. Both withheld and separately paid fees are covered. A second receipt fails. |
| Calendar | Daily, weekly, twice monthly, 5/20, 15/month-end, January 30/31, leap and non-leap February, explicit month-end, edited dates and centavo remainders. |
| Payments | Partial, late, advance, multi-term, separate charges, principal-only, duplicate submissions, excess allocation, full settlement, reversals and locked statements. An early principal payoff can leave interest and fees due. |
| Accounting | Each transaction balances. A combined debit correction leaves cash unchanged. New combined evidence waits for review. A replaced bill is counted once. An installment contributes its unpaid amount to forecasts. |
| Editing | A new weekly tail retains previous paid identifiers and entries. A principal change or replacement of allocated rows fails. A change reason and previous rows remain available. |
| Migration | Schema 4 loans await review with their old terms and balances. Matching the fictional original receipt and payments preserves entry identity. Encrypted restore checks allocation integrity and rejects changed totals. |
| Device workflows | Separate setup modes, manual dates, preview, funding, payment confirmation, calendar, offline unlock, encrypted backup and restore, review matching, compact layout and dark mode. |

The mobile example posts ₱10,000 and allocates a ₱1,600 payment across two installments. The expected closing wallet is ₱8,400, outstanding principal ₱8,600, interest paid ₱200 and remaining contract ₱9,400. The example also verifies restoration with a different PIN.

The demo review badge includes the two previously unassigned loan entries as well as one pending import. The initial UI tests expected just the import. Updated tests check all three, removal of one review item, and the separate matching path back to one pending import without changing the ₱64,652.35 demo balance.

## Reproduce

Use Node 24. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npx playwright install --with-deps chromium webkit`, `npm run e2e` and `node tests/subpath.mjs`. To exercise an in-place update, pass a trusted previous build to `node tests/update.mjs path/to/old/dist`. Local update checks passed for v2.1, v2.2 and v2.3 in Chromium and v2.3 in WebKit. The v2.3 test creates a prior loan schedule, upgrades, reopens offline and verifies its review flag and the unchanged cash balance.

These automated checks do not establish behavior on physical iPhone hardware, long-term browser storage retention, lender-specific interest rules or results for owner records. Verify your own agreement against the preview and retain an independent encrypted backup.

# Personal Finance 2027 v2.3 verification

[Unlock screen](evidence/v2.3/unlock.png) · [Partial entry](evidence/v2.3/entry.png)

The keypad tests cover touch entry, deletion, keyboard input, automatic submission, mismatched PINs, the help dialog, encrypted export and recovery. Layout checks cover 320 × 568 through 430 × 932 phones and a tablet viewport. The upgrade test accepts both old passphrase builds and v2.2 PIN builds. Automated browser checks use simulated devices and fictional records.

# Personal Finance 2027 v2.2 verification

The PIN tests cover numeric format, leading zeros, confirmation, stale and incorrect PINs, rotation, offline unlock, retry delays across reloads and separation of local keys from portable exports. Browser workflows exercise passphrase conversion, interrupted storage writes, tampered backup rejection and restoration with a new PIN. The upgrade harness accepts a previous build directory via `node tests/update.mjs path/to/previous/dist`.

All records are fictional. Chromium and WebKit automation cannot establish native iPhone keypad behavior or long-term website storage retention. Verify backup and recovery on your own device before relying on local data.

# Personal Finance 2027 v2.1 verification

[Screen gallery](evidence/v2.1/) · [Upgrade and recovery](MIGRATION.md) · [CI history](https://github.com/benedictcastro/personal-finance-2027/actions)

The design release builds on 3b3d1ad. Tests use fictional records, isolated storage and simulated mail consent. No owner vault, mailbox or bank login is needed.

| Scope | Evidence |
|---|---|
| Wallet and privacy | Five local images decode in both browser engines. The grid keeps two columns and single-line default names at 320, 375, 390 and 430 CSS pixels. List, grouping, local image override, reorder persistence, keyboard focus, verification date and privacy are covered. |
| Dashboard and navigation | Checked light and dark screenshots, abstract balance card, icon, month and privacy controls, stat tiles, module shortcuts and capsule navigation. Mobile tests check overflow, 44-pixel targets, simulated safe areas and enlarged text. |
| Planning | Browser tests save twice-monthly utility dates and a weekly loan in an encrypted vault, reopen offline, and check pause, resume and reminder settings. Unit tests cover all four frequencies, leap days, distinct short-month dates, intervals, conflict handling, skips and allocation of partial payments. |
| Regression protection | Tests cover older encrypted schemas, failed writes, tampered backups, restore, reconciliation locks, journal consistency, imports, exports, Gmail simulations, worker updates and offline restart. |
| Device checks | Chromium and WebKit emulate mobile viewports on Linux. A physical iPhone, VoiceOver, real inbox consent, private account balances and Home Screen icon refresh require separate device checks. |

Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run e2e` and `node tests/subpath.mjs`. To verify the warm upgrade, pass an earlier release's extracted dist directory to `node tests/update.mjs`. It recreates the Pages cache lifetime, uses an isolated synthetic encrypted vault, checks for the local wallet logo and compares the balance again offline.

---

# Personal Finance 2027 v2.0 · local release review

Base commit **8971820**, implementation commit **e67bbea**, local branch **upgrade/pf2027-v2**. This report concerns synthetic data and locally served production files. No access to a private installation, personal mailbox, live statements or real bank account was needed. [Recovery instructions](MIGRATION.md) apply before any upgrade.

## Deployment check

[GitHub Pages published v2](https://github.com/benedictcastro/personal-finance-2027/actions/runs/52534047507) at the original address. An additional upgrade test found that an existing browser could cache the v1 start page in the new offline installation. The local test reproduced the failure with the ten-minute HTTP cache lifetime used by Pages. After changing the installer to reload its files, the same test passed the v1 upgrade, balance comparison and offline unlock.

## Verification context

The clean starting revision contained two receipt tests beyond the 15 described in the original release notes. The pre-change clean installation, type check, lint, 17 unit and integration tests, production build, 14 browser runs and scoped offline test passed. The baseline used 11 cached files. The v2 shell adds the local records worker.

The branch retains the original origin and path contract, manifest, storage key, key derivation, journal and reversal semantics, receipt parsers, mapping, review, statement reconciliation, verified-period locks, idle lock, Gmail consent model, optional collector and Pages deployment mechanism. Reviewed risks included pre-existing data, stale tabs, double counting fees or scheduled income, ambiguous evidence, leaking hidden amounts, worker upgrades and shared-origin trust. The base had no uncommitted owner changes.

## Final verification

Local Linux environment, Node 24.22.3, npm, Playwright 1.66.1 with Chromium and WebKit. Browser shared libraries were supplied through the environment. Tests use desktop engines with mobile viewports, touch and reduced motion. No physical iPhone or native VoiceOver behavior was tested.

| Command | Local result |
|---|---|
| npm ci | Clean installation from the pinned lockfile |
| npm audit --audit-level=high | 0 reported vulnerabilities |
| npm run typecheck | Passed |
| npm run lint | Passed |
| npm test | 28 passed in 2 files |
| npm run build | Passed, including versioned offline shell |
| npm run e2e | 30 passed, 15 scenarios per engine |
| node tests/subpath.mjs | Passed, 12 scoped shell files and offline launch |
| node tests/update.mjs /path/to/v1/dist | Passed, same path and second offline unlock |
| node tests/capacity.mjs | Chromium production measurements below |

The update test takes the previous revision's built folder as an argument. It creates a synthetic encrypted installation with the v1 UI, updates its worker using the same origin and repository path, unlocks in v2 and repeats offline. The test checks the original −₱12.34 ledger amount. No old build or private recovery file is bundled.

During development, new labels made some tests ambiguous, a byte conversion optimization failed backup and receipt regressions, and a keyboard smoke test found that the browser dropped focus after Escape. The label checks now use accessible roles. Byte decoding uses the matching byte offset. Modal cleanup runs before detachment and restores focus to the initiating control. The final checks above supersede those development runs.

## Accounting controls

The upgrade fixture was independently expressed as domain operations in tests/upgrade.test.ts. Every expected integer-centavo result matched. The supplied private reference kit is excluded.

| Measure | Centavos |
|---|---:|
| MariBank | 1,698,000 |
| GCash | 275,000 |
| GoTyme | 100,000 |
| Metrobank | 2,748,500 |
| Cash | 40,000 |
| Recorded liquid funds | 4,861,500 |
| Income | 2,500,000 |
| Expenses | 28,500 |
| Surplus | 2,471,500 |
| Outstanding loan | 700,000 |
| Receivable | 10,000 |
| Net worth | 4,171,500 |
| Active reservation | 500,000 |
| Unpaid bills | 245,000 |
| Safe to spend | 4,116,500 |
| Unreceived salary | 2,500,000 |
| Forecast liquid funds | 7,116,500 |

The existing fictional demo is a different ledger. Its recorded funds are ₱64,652.35. The tests retain the original reference totals and distinguish two similar real purchases from duplicated evidence.

## Synthetic capacity

A local server serves the built app under the production subpath. The benchmark imports distinct signed Transport rows with references into an empty encrypted vault, checks the reloaded total, filters History by a single reference and adds a cash entry. Measurements preceded the final dialog focus change. Durations are wall-clock milliseconds from Playwright, including UI waits. They are single-run observations, not phone performance predictions.

| Entries | CSV read + preview | Confirm + encrypted save | Reloaded unlock to Home | Search to matching daily total | Save one extra entry |
|---:|---:|---:|---:|---:|---:|
| 10,000 | 1,769 | 887 | 912 | 62 | 1,561 |
| 50,000 | 4,020 | 4,462 | 2,106 | 118 | 4,166 |

History displays 50 rows per page. Large statement previews, authenticated parsing and encryption run in local workers. Full snapshots still need memory and time for cloning, serialization, worker transfer, readback and rendering. At 50,000 entries a save can take several seconds. Wait for confirmation. Real receipt-heavy data, memory pressure, eviction and device quotas remain owner checks.

## Acceptance map

The following are the local checks for the requested IDs. A pass in a simulated environment does not verify a third-party service or hardware.

| IDs | Evidence and result |
|---|---|
| MIG-01, MIG-02, MIG-03 | Legacy migration twice, populated evidence, audit, locks, unsupported payload, wrong passphrase, tamper, in-place upgrade with forced transaction abort, unchanged envelope and recovery. Unit, upgrade, workflows and update suites |
| LED-01, LED-02, LED-03 | All controls above, balanced journal, exact transfer fee, reversal, predecessor and evidence handling. Unit, upgrade and mobile |
| LED-04 | Actual minus ledger, rejected locked posting, verified cash coverage, explicit reopening and correction. Unit and mobile |
| LED-05, LED-06, LED-07 | Loan, interest, full card purchase, payment, overpayment rejection, lend, collection, accrual and partial clearance. Unit and upgrade |
| IMP-01, IMP-02 | Repeated rows, equivalent CSV and XLSX, legitimate equal amounts, unknown fields, date, currency, failure, pending, unreadable and password PDF, cancel. Unit, upgrade and mobile |
| IMP-03, IMP-04 | Delayed matching via clearing with a separate fee, bill notices blocked, unknown receipt review, rejected failed source and receipt totals. Unit and upgrade |
| AUTH-01 | Mocked Google sign-in, restricted scope, read-only requests, 401/403/429, second-page failure, no advance, retry and revoke. Unit, mobile and workflows |
| SEC-01, SEC-02 | Encrypted output and storage checks, DOM masking, text-only HTML treatment, spreadsheet formula neutralization, static asset scope, no unrequested network traffic on gallery routes, tracked content and package inventory review |
| PWA-01, PWA-02 | Offline reload, old-worker update, abort, injected quota error, preserved payload, retry and double submit. Mobile, workflows, update and subpath |
| UI-01, UI-02, UI-03, UI-04 | Navigation, grid/list persistence, five original IDs, long press, keyboard move, label, image, grouping, pocket transfer without added funds, unset and negative large values. Visual and workflows |
| UI-05, UI-06 | Keypad, repeat, cancel, double submit, undo, local grammar, rejected ambiguity and explicit confirmation. Upgrade and workflows |
| UI-07, UI-08, UI-09 | Month-end and leap anchors, idempotent generation, skipped reminders, rollover, overspend, subcategory, refund, partial salary and bill, reserves and forecast. Upgrade and workflows |
| UI-10, UI-11 | Manual source and wallet filtering, from date, calendar selection, editor and retained selection, daily net, period CSV compared to category total, journal export. Workflows and mobile |
| UI-12, UI-13 | 320, 375, 390 and 430 CSS px, additional desktop width, 100% and 200% root text sizing, reduced motion, light and dark, emulated 47 px top and 34 px bottom insets. Checked visible control geometry, horizontal overflow, dock position, native dialog dismissal and focus return. Visual and workflows |
| PERF-01 | Both scale tests completed with a verified encrypted reload. See timings and limits above |

Solid foreground/background contrast samples using relative luminance were 14.43 for light body text, 5.48 for light secondary text, 12.22 for dark body text, 8.06 for dark secondary text and 9.98 for the primary button. White against the five wallet gradient start colors ranged from 5.16 to 9.01. These samples and screen review do not constitute a full accessibility certification.

The [gallery](evidence/v2/index.html) includes fictional captures of Welcome, Home, grid, list, wallet detail, Add, Plan, History, calendar, review, Reports and Settings. Each screen has light and dark versions. Unrelated legacy evidence at the parent level is retained for comparison.

## Explicit limits and owner checks

- OPT-01. No OCR engine. Enter receipt details by hand, attach a private image if desired or map trusted text. No remote recognition is used.
- OPT-02. Structured Shortcut templates and duplicate handling are tested with synthetic data. Phone triggers, delivery and permissions remain unverified. Use Files or manual entry.
- OPT-03. Due reminders are in-app. There is no push delivery, external calendar export, integrated microphone or Siri control.
- OWNER-01. Before migration, test a private backup and restore, physical installation, safe areas, system text scaling, VoiceOver, keyboard, lock, Files, airplane mode, suspension and restart. Compare original totals, evidence and verified coverage before and after.
- OWNER-02. Live restricted Gmail OAuth, individual bank formats, optional Apps Script, quotas and revocation require the owner's authorization and private tests. No direct live banking access exists.
- No authorized original bank artwork was established. Only clearly identified initials, a cash glyph and the optional local image picker ship. No hotlinks or owner screenshot were used.
- Only after approval, review the branch against the current main branch, merge and allow Verify and deploy to publish the static build. Check the deployed revision, existing path, backup and offline restart. Follow MIGRATION.md for recovery. Do not uninstall the PWA to update it.
