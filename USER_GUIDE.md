# Daily use and recovery

### Unlock and change your PIN

New installation? Tap four digits on the number pad, then enter the same four digits again to create your vault. Leading zeros work. Save a backup and recovery code in Settings.

Already using a PIN? The same four digits work. One dot fills per digit. Use the delete key for corrections. The app checks the fourth digit automatically. A physical keyboard also works. For encrypted export or restore, tap **Forgot PIN?**. Avoid birthdays and never reuse a banking PIN. Users with older passphrase vaults should export the encrypted vault, enter their previous passphrase once and set the PIN. See [upgrade instructions](MIGRATION.md). After setup only the PIN is needed to unlock. Five failed attempts trigger a 30-second delay. Further incorrect attempts increase the delay. Settings → Change PIN requires the current PIN and locks the app on success. It keeps your backup recovery code.

### Start with records you can verify

Home shows posted money across wallets through today. The month control filters income, spending and recent entries. The eye hides financial screens and closes any open sheet. Lock the app to hide all data. Zeros represent the sum of known entries, never a claim about a live balance. Tap a wallet for its opening, reservations, timeline and activity. Add a savings pocket only when the parent balance excludes that pocket. Empty non-default accounts can be archived. The original cash wallet is the quick-entry default.

### Navigate the upgrade

- Tap the gear on Home or Wallet for Settings. Customize Home lets you hide sections or move them up. The month picker changes income, expenses and recent activity. Funds are current. Check the date shown on each report or forecast.
- Use Wallet → Grid or List. Hold a card until its options open, or use the three dots and Move up or Move down. Group sorts the display into sections while keeping your order inside each group. Tap a card for recent entries, reconciliation and archive controls.
- MariBank, GCash, GoTyme, Metrobank and Cash have built-in icons that work offline. In wallet options select a permitted local image up to 250 kB. A percentage and effective date are for your reference. Record actual interest as income. No rate is guessed and no interest is automatically credited.
- History uses posting dates. Select Calendar and tap a day. The dots indicate activity. The date button announces the count and net cash movement. Filter by wallet for its end-of-day balance. Opening balances are excluded from daily movement. Status → Audit includes reversed originals. Review opens the separate evidence inbox.
- Use Settings → Categories to add, rename or archive custom names. Names on existing entries remain as recorded. For a quick new name, type it on Add and select Save as new category under Details.

### Record and correct

- Tap Add, type pesos and save for a cash expense. Use up to two decimal places. Income defaults to Metrobank. Choose Transfer for moving money internally, including bank to cash at an ATM. Enter the fee separately in Details. Fees are independent postings, so correct both records if needed.
- Select More types for refunds, cashback, loan proceeds, principal, investments at cost, a card purchase or payment, lending, collections, clearing and adjustments. Refunds reduce the original spending category. For an active loan, use Record payment so the split is allocated to its schedule. Use In transit and then From transit with the same reference for known own funds that settle on different dates. Check the outstanding balance in Reports. Unknown ownership belongs in review.
- Details accepts event and posting dates, reference, merchant, notes, bill, expense split and an optional small PNG/JPEG receipt. A split amount is part of the entered total. A posting date takes precedence in balance reports. Do not attach sensitive identifiers or secrets. Category defaults to a unique matching rule or Other. Record only realized entries.
- Home → Recent activity → See all searches all dates. Open a transaction to edit or reverse. Edits preserve the reversed original. Reversing returns linked evidence to review. For a verified period tap the relevant wallet coverage row and explicitly reopen first. Re-verify after corrections.
- Settings → Audit history shows timestamped actions. Settings → Export records gives the detailed plaintext journal, including reversal lines. Plan → Reports & exports provides period statements and a UTF-8 CSV with plan and reconciliation snapshots. In Excel LTSC 2021 use Data → From Text/CSV, UTF-8 and comma separator. Treat free-text identifiers as text. Never share an unencrypted export inadvertently.

### Quick entry

Use the number pad or type directly in Amount. Type a sentence or repeat opens a local parser. Try “Lunch 150 cash”, “Salary 25k Metrobank” or “Transfer 500 GCash to MariBank fee 15”. “Sahod” and “lipat” are also recognized. Enter dates manually. Preview only fills fields. Check all fields and tap Save entry. Do not dictate secrets. The app has no microphone integration.

For repeat purchases select Keep as a repeat template under Details. Templates store a link to a prior entry. Verify each new draft. Fees, evidence and split allocations are not copied. Undo reverses the new entry and any fees saved with it. Later edits of a principal or fee are independent. Enter the principal separately when a GCash total already includes a fee. Attach images manually. Scans do not extract text.

### Review and import

Use a trusted original statement. Never upload it to GitHub. Choose Wallet → wallet → Import statement. CSV uses one header row and equal column counts. XLSX reads the first worksheet. Export formula cells as plain values. Choose encoding before selecting the file. For a PDF, enter a password only into the local PDF prompt. Check extracted text and edit it to a comma-separated table with a header before mapping. Reject scanned, unreadable or reordered content. Use a local CSV export or manual entry instead. No OCR or automatic bank-template support is implied.

Example for a single wallet, with fictional data:

    date,description,amount,reference,currency,status
    2027-01-04,TRANSPORT,-125.25,ride001,PHP,posted

Choose the source, map date and signed amount (or separate debit and credit) plus description, reference, direction, posting date, status, currency and stable source ID where present. Map status explicitly, including for failed or pending records. A positive amount without direction is incoming. Debit or OUT means outgoing. A missing currency column is allowed only for known PHP-only data. Choose ISO dates or the correct day/month order, and point, comma or integer centavos. Quote CSV fields containing delimiters. Use a completed period including all rows. Opening control compares with the recorded start. Count includes every row. Net movement control includes pending rows with usable PHP amounts and directions, excluding rejected rows. Check closing control against the original. Compare every preview before confirming. Cancel leaves the ledger unchanged.

Exact fictional descriptors such as TRANSPORT, RESTAURANT and PAYROLL and wallet-approved category rules can post in a confirmed statement or manual batch. Unknowns, conflicts, unresolved duplicates and most alerts stay in Needs review. Verify the evidence. Match an existing same-direction transaction when possible. Otherwise Edit & approve posts a distinct entry. Skip excludes evidence, while Import history retains it. Never convert an outstanding bill notice directly into a payment. Create the bill and skip the notice. Undo batch reverses its postings and marks its sources rejected. Reopen individual skipped records through Import history when necessary. Re-import of identical evidence stays idempotent. Identical files with no distinguishing identifiers cannot be told apart. For distinct real events use stable unique identifiers.

### Reconcile, budget and plan

- Record the wallet's actual end-of-day balance or a cash count in Wallet. Difference equals actual minus ledger. Investigate missing transactions, dates, duplicate postings, fee/interest amounts and opening snapshots. No balancing adjustment is generated. A zero difference locks through that date. Coverage rows without closing values do not verify balances. Verify independently even when a balance happens to match.
- For a single bill select One time. For repeated bills choose a payment frequency. Record payment from the bill for full or partial settlement. Cash basis recognizes expense on payment. For one-time bills the optional accrual creates the entire expense and a payable immediately at the selected date. Clearance reduces the payable. Check accrued terms before saving, as original accrual editing is restricted. Use Home → Upcoming for overdue amounts. No push notification is promised.
- Schedule one Payday window per expected net deposit. Specify a category such as Salary, Bonus or Allowance and actual receiving wallet. Add gross pay only for comparison. Use an exact payroll rule after verification. Estimates never move money.
- Budgets use a selected start through month end, seven days or an explicit payday end. Add another window for the next period. Savings reservations reduce availability without creating assets. Update or release them as needed. A later purchase can reduce availability below zero. Do not also reserve the same money for bills. Safe-to-spend subtracts current reservations and unpaid bills due by period end. Reports use the selected period for flows and closing date for stocks. Forecast adds outstanding scheduled pay in the remaining period. Cards, loans, receivables and investment costs are aggregated by class. Use references to distinguish counterparties.

### Plan over time

- In **Bills → New bill**, select a frequency for a utility, subscription or other planned payment. **Plan → Recurring** also supports saved expense templates, expected pay, quarterly, yearly and custom intervals. A template supplies editable defaults. Review the wallet, name, amount and category before saving.
- Choose Daily, Weekly, Bi-monthly (twice a month), or Monthly. The start date is the earliest allowed date. A later first due date sets the anchor. Weekly uses the same weekday. Monthly returns to the original day after a short month. For twice a month, choose two different days in ascending order. Dates such as 30 and 31 become the final two days in February. The preview shows the first match on or after the chosen boundary.
- Set a last date for up to 600 occurrences or leave it empty to plan a year ahead on each unlock. Select a month in Bills or Payday to see its dates. Skip or change one unpaid date there. Pause in Recurring removes future unfulfilled dates. Resume starts from today. If a future date overlaps another plan, automatic extension pauses before that date. Check both plans before resuming.
- Recurring pay matches an income on the scheduled posting date, wallet and category. Use a single Payday window for variable deposit dates.
- Reminders appear in the app. Muting reminders hides them from upcoming lists while preserving amounts in forecasts. Pausing debt reminders preserves the underlying principal and estimates. No scheduled item moves money automatically.
- Budget carry is opt-in on the receiving window. It takes positive unused funds from the previous adjacent window for the same category. All-expense and individual category windows can overlap. Never sum them. Record a refund with the original purchase. For split purchases assign the correct refund category manually.
- Goals reserve part of an existing balance. A linked transfer is an optional record of funding. Use the destination savings wallet for the reservation. Release & archive retains the previous goal. Exclude savings pockets from the parent balance.
- Open **Plan → Debts & cards** for existing and new loans, receipt confirmation, repayment schedules, payment matching and corrections. See the [complete loan guide](LOAN_MANAGEMENT.md). Under Credit cards record each purchase once and repay principal separately. Use Receivables to track lending and collection.
- Forecast subtracts open bills and scheduled repayments from actual cash through your chosen date. Safe to spend also excludes active reserves. Projected liquid funds include unreceived pay and retain reserved cash. Collections and unlinked liability schedules are excluded. Do not enter the same obligation under both Bills and a debt schedule. Forecast accuracy depends on complete records.
- Reports open from Home and Plan. Wallet and category filters apply to flows. Full balance and planning snapshots appear with all wallets and categories selected. Annual comparisons cover the full selected year. A filtered journal keeps both sides of matching entries. The summary only includes matching category lines.

### Protect your vault

Use Settings → Encrypted backup at least weekly and after imports. The app records a request, not proof that Files saved the download. Verify file size and restore on a separate installation. Keep at least two generations. Save your recovery code separately from the file. The PIN alone cannot restore an export. Lock now, choose Forgot PIN? → Restore backup, select the encrypted JSON, enter the matching recovery code or the original passphrase for older backups, set a PIN and confirm replacement only after safeguarding the newer vault. Each restore generates a new code for future backups. Save it and download a fresh backup. There is no merge or password reset. A bad password, corruption or unsupported schema leaves current data intact.

If a save fails, check storage and reload after closing other app windows. Recheck the last action before retrying. For missing data verify the installation and origin before entering anything. Never clear website data or reinstall without a verified backup. For updates close all windows and reopen online. A stale offline shell may require a second launch. Lock and leave the app before sharing the phone. Local deletion uses Settings → Erase local vault → type ERASE. Remove backups, exports, Gmail captures and collector access separately.
