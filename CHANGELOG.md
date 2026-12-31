# 2.4.0 · Loan management

- Added separate existing and new loan workflows, manual and computed schedules, preview, date overrides, fee treatment and explicit receipt confirmation.
- Added dated history, CSV paste, undated opening summaries, ledger matching, grouped payment allocation, reversals and future restructuring.
- Connected outstanding payments to the dashboard, calendar, wallet postings, forecasts, payday reserve, reporting and review inbox. Added explicit handling for duplicated bills and combined statement amounts.
- Upgraded to schema 5 while retaining earlier vault and PIN formats. Existing loans and unassigned principal entries require review. See [migration](MIGRATION.md) before opening the update.
- Added [mobile evidence](evidence/v2.4/), [loan instructions](LOAN_MANAGEMENT.md) and accounting and end-to-end regression tests.

# 2.3.0 · PIN keypad

- Tap a built-in number pad on setup and unlock. Four dots show progress and the fourth digit submits the PIN automatically.
- Use Need help? or Forgot PIN? for recovery and encrypted export. Existing PINs and backup codes are unchanged.
- Added physical keyboard support and a compact layout for smaller screens.

# 2.2.0 · four-digit PIN

- Unlock with a masked four-digit PIN on this installation. Change it in Settings. Repeated incorrect entries trigger increasing delays.
- Convert an existing local vault once using the original passphrase. Export the encrypted original before conversion.
- Store a separate recovery code for new encrypted backups. Old backups still require their original passphrase. See [recovery](MIGRATION.md).

# 2.1.0 · dashboard, wallets and schedules

- Replaced scenic imagery with a green balance card, compact planning tiles, local wallet marks, a new app icon and a translucent navigation bar.
- Added daily, weekly, twice-monthly and monthly schedules to bills, utilities, subscriptions, expense templates and debt plans. The calendar keeps dates distinct in February and preserves month-end anchors.
- Added notes, source wallets, reminder controls and optional rolling bill dates. Scheduled items still require actual payments to be recorded.
- Updated the encrypted ledger to schema 4. [Export a recovery copy before first unlock](MIGRATION.md). Existing custom schedules, ledger entries and loan terms are preserved.
- Included [screens from fictional data](evidence/v2.1/) and [verification notes](QA_REPORT.md).

# 2.0.0 · offline release

- Based on 8971820, preserving the upstream authenticated GCash and Metrobank receipt filters.
- Added a versioned encrypted vault migration with pre-unlock export, strict preflight and in-transaction verification. Kept the original origin, IndexedDB keys and offline scope.
- Reorganized the four primary destinations, added configurable Home sections, wallet cards, local icon selection, persistent ordering and a separate Add sheet.
- Added a keypad, sentence drafts, templates, confirmed-save undo and a searchable calendar with daily totals.
- Added recurring plans, budget carry, goal and transfer links, named liabilities, installment estimates, receivables, forecast and notes. Expanded reporting, category summaries and journal export.
- Added clearing for delayed transfers, stronger notice checks, Gmail attempt history and local workers for larger datasets. Extended automated coverage and included fictional evidence.
- Fixed an upgrade issue where the new service worker could reuse an older start page from the browser cache. See [migration instructions](MIGRATION.md) and [test results](QA_REPORT.md).

# 1.0.0 · initial offline release

- Added encrypted local owner vault, restore, isolated demo, scoped offline shell and iPhone layout.
- Added balanced postings, corrections, wallet history, bill payments, savings reservations, payday windows, budget tracking and journal exports.
- Added previewed generic imports, review and reconciliation, foreground Gmail integration, opt-in scheduled collector source and Shortcuts recipes.
- Added synthetic regression controls, mobile browser QA and Pages workflow.

See INTEGRATION_STATUS.md for the outstanding live and device verification gates.
