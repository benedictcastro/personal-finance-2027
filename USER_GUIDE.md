# Daily use and recovery

### Start with records you can verify

Home shows posted money across wallets through today. The month control filters income, spending and recent entries. The eye masks amounts on summaries. Lock the app to hide all data. Zeros represent the sum of known entries, never a claim about a live balance. Tap a wallet for its opening, reservations, timeline and activity. Add a savings pocket only when the parent balance excludes that pocket. Empty non-default accounts can be archived. The original cash wallet is the quick-entry default.

### Record and correct

- Tap Add, type pesos and save for a cash expense. Use up to two decimal places. Income defaults to Metrobank. Choose Transfer for moving money internally, including bank to cash at an ATM. Enter the fee separately in Details. Fees are independent postings, so correct both records if needed.
- Select More types for refunds, cashback, loan proceeds, principal, investments at cost, a card purchase or payment, lending, collections, clearing and adjustments. Refunds reduce the original spending category. Use Principal repayment plus separate interest for a loan. Use In transit and then From transit with the same reference for known own funds that settle on different dates. Check the outstanding balance in Reports. Unknown ownership belongs in review.
- Details accepts event and posting dates, reference, merchant, notes, bill, expense split and an optional small PNG/JPEG receipt. A split amount is part of the entered total. A posting date takes precedence in balance reports. Do not attach sensitive identifiers or secrets. Category defaults to a unique matching rule or Other. Record only realized entries.
- Home → Recent activity → See all searches all dates. Open a transaction to edit or reverse. Edits preserve the reversed original. Reversing returns linked evidence to review. For a verified period tap the relevant wallet coverage row and explicitly reopen first. Re-verify after corrections.
- Settings → Audit history shows timestamped actions. Settings → Export records gives the detailed plaintext journal, including reversal lines. Insights → Reports & exports provides period statements and a UTF-8 CSV with plan and reconciliation snapshots. In Excel LTSC 2021 use Data → From Text/CSV, UTF-8 and comma separator. Treat free-text identifiers as text. Never share an unencrypted export inadvertently.

### Review and import

Use a trusted original statement. Never upload it to GitHub. Choose Wallets → wallet → Import statement. CSV uses one header row and equal column counts. XLSX reads the first worksheet. Export formula cells as plain values. Choose encoding before selecting the file. For a PDF, enter a password only into the local PDF prompt. Check extracted text and edit it to a comma-separated table with a header before mapping. Reject scanned, unreadable or reordered content. Use a local CSV export or manual entry instead. No OCR or automatic bank-template support is implied.

Example for a single wallet, with fictional data:

    date,description,amount,reference,currency,status
    2027-01-04,TRANSPORT,-125.25,ride001,PHP,posted

Choose the source, map date and signed amount (or separate debit and credit) plus description, reference, direction, posting date, status, currency and stable source ID where present. Map status explicitly, including for failed or pending records. A positive amount without direction is incoming. Debit or OUT means outgoing. A missing currency column is allowed only for known PHP-only data. Choose ISO dates or the correct day/month order, and point, comma or integer centavos. Quote CSV fields containing delimiters. Use a completed period including all rows. Opening control compares with the recorded start. Count includes every row. Net movement control includes pending rows with usable PHP amounts and directions, excluding rejected rows. Check closing control against the original. Compare every preview before confirming. Cancel leaves the ledger unchanged.

Exact fictional descriptors such as TRANSPORT, RESTAURANT and PAYROLL and wallet-approved category rules can post in a confirmed statement or manual batch. Unknowns, conflicts, unresolved duplicates and most alerts stay in Needs review. Verify the evidence. Match an existing same-direction transaction when possible. Otherwise Edit & approve posts a distinct entry. Skip excludes evidence, while Import history retains it. Never convert an outstanding bill notice directly into a payment. Create the bill and skip the notice. Undo batch reverses its postings and marks its sources rejected. Reopen individual skipped records through Import history when necessary. Re-import of identical evidence stays idempotent. Identical files with no distinguishing identifiers cannot be told apart. For distinct real events use stable unique identifiers.

### Reconcile, budget and plan

- Record the wallet's actual end-of-day balance or a cash count in Wallets. Difference equals actual minus ledger. Investigate missing transactions, dates, duplicate postings, fee/interest amounts and opening snapshots. No balancing adjustment is generated. A zero difference locks through that date. Coverage rows without closing values do not verify balances. Verify independently even when a balance happens to match.
- Add one bill per period. Record payment from the bill for full or partial settlement. Cash basis recognizes expense on payment. The optional accrual creates the entire expense and a payable immediately at the selected date. Clearance reduces the payable. Check accrued terms before saving, as original accrual editing is restricted. Use Home → Bills & reminders for overdue amounts. No push notification is promised.
- Schedule one Payday window per expected net deposit. Specify a category such as Salary, Bonus or Allowance and actual receiving wallet. Add gross pay only for comparison. Use an exact payroll rule after verification. Estimates never move money.
- Budgets use a selected start through month end, seven days or an explicit payday end. Add another window for the next period. Savings reservations reduce availability without creating assets. Update or release them as needed. A later purchase can reduce availability below zero. Do not also reserve the same money for bills. Safe-to-spend subtracts current reservations and unpaid bills due by period end. Reports use the selected period for flows and closing date for stocks. Forecast adds outstanding scheduled pay in the remaining period. Cards, loans, receivables and investment costs are aggregated by class. Use references to distinguish counterparties.

### Protect your vault

Use Settings → Encrypted backup at least weekly and after imports. The app records a request, not proof that Files saved the download. Verify file size and restore on a separate installation. Keep at least two generations. Backups are encrypted with the original passphrase. Lock now, choose Restore backup, select the encrypted JSON, enter that passphrase and confirm replacement only after safeguarding the newer vault. There is no merge or password reset. A bad password, corruption or unsupported schema leaves current data intact.

If a save fails, check storage and reload after closing other app windows. Recheck the last action before retrying. For missing data verify the installation and origin before entering anything. Never clear website data or reinstall without a verified backup. For updates close all windows and reopen online. A stale offline shell may require a second launch. Lock and leave the app before sharing the phone. Local deletion uses Settings → Erase local vault → type ERASE. Remove backups, exports, Gmail captures and collector access separately.
