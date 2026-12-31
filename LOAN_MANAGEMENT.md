# Loan management · Personal Finance 2027 v2.4

Open **Home → Debts** or **Plan → Debts & cards**. The first balance is the principal in the general ledger across all loans. The other totals come from confirmed contracts. A review message explains discrepancies when older balances have no confirmed terms. Credit cards retain their original purchase, statement and payment controls under **Credit cards**. Lending to others stays in Receivables.

## Choose a starting point

**Existing loan** carries forward a prior agreement. Use the original amount borrowed, receipt date and entire original term. Use the first day covered by your records for the ledger opening date. The app records only remaining principal against opening equity. Do not enter the same proceeds again. There are three ways to account for earlier payments.

1. Enter each actual date, receipt total, principal, interest, fees, reference and notes. Add as many rows as you need.
2. Paste multiple payments as CSV without a header, one payment per line. Use ISO dates and plain peso decimals. The columns are date, total, principal, interest, fees, reference and notes. Quote any field containing a comma.

       2026-01-15,1100,1000,90,10,R01,First payment
       2026-02-15,1100,1000,90,10,R02,"Receipt, printed"

3. If dates are unknown, choose **Opening summary** and enter accumulated amounts once. That summary has no payment date. It replaces the dated history for the period before opening.

Each split must balance. The opening date itself belongs to the ledger. For a principal receipt already in History, choose the matching receipt instead of an opening liability. For payments already in the ledger, use **Match ledger payments**. Select principal repayments and related interest or fee entries. The original entries, posting dates and verified balances stay in place. Check the after-payment totals before saving. Post any missing payments on or after opening through **Record payment**, using actual dates.

**New loan** starts an agreement. Choose the gross principal, receiving wallet and usual repayment wallet. A fee included in installments belongs under total scheduled fees. Record a one-time fee separately as withheld from proceeds or paid from its own wallet. Confirm receipt only when the money arrives. **Save plan only** creates an inactive schedule without a journal entry. Open **Review receipt** later to confirm or link a matching gross receipt. Future-dated receipts cannot be posted early. If a matched receipt already has a separate fee entry, keep that fee in History and omit a second receipt fee in setup.

## Agree the schedule

- Choose interest-free, a fixed interest amount, a flat percentage for the entire loan term, or manual lender terms. A 5% flat rate on ₱10,000 means ₱500 for the whole term. For APR, variable rates, declining balances, rebates and lender-specific policies use the lender's actual breakdown under Manual.
- Choose 1–600 installments and daily, weekly, twice monthly or monthly recurrence. For twice monthly enter two ascending cutoff days. Day 31 means the last available day. For a monthly term starting on a short month-end, select the last-day option to follow subsequent month ends.
- Leave the regular payment blank for equal totals with the remainder on the last installment. A specified regular amount includes principal, interest and scheduled fees. The last row settles any remainder.
- In **Preview schedule** tap a numbered row to edit the date or any of the three amounts. Apply each change. Keep dates increasing and principal equal to the agreement. In Manual mode the updated row totals are authoritative. Check the total cost and every due date against the signed agreement.

## Record and reconcile a payment

Choose **Record payment** on a loan or a specific installment. The earliest open installment is the default. Enter the actual amount and date. Suggested payments go to fees, interest and then principal on each selected installment before moving to the next. Edit each component to match the lender's receipt, including principal-only and charge-only payments. No late penalty or interest is estimated from elapsed days. Preview shows which terms will receive the money.

- For a partial payment, enter the amount actually paid and inspect the split. An overdue partial payment stays in the overdue queue.
- For an advance payment, choose the future installment. For multiple installments enter the combined total. **Pay all remaining** includes all outstanding contractual charges. Record negotiated changes before settling. Paying principal alone can leave charges due.
- Use a distinct reference for each payment, especially identical amounts on one day. Amounts that exceed a component or the remaining schedule cannot be posted. Resolve the difference with the lender before confirming.
- **Match ledger** links existing entries from one wallet and posting date. For a single unsplit debit recorded under the wrong class, choose **Split debit**. Verify the breakdown and explicitly confirm the correction. This reverses the old entry and posts linked replacements with the same total wallet debit. Recheck any evidence returned to Review. Verified periods must be reopened first.
- Open **Payments & linked records** to inspect receipts and allocations. Reverse a posted payment as a group or unlink an independent match. Previously linked legacy principal must remain linked. For an incorrect new recognition, reverse or unlink the subsequent payments first, then use **Correct loan recognition**. This cancels the agreement and preserves its audit trail. It cannot reverse an independently matched receipt.
- Use **Edit loan & schedule** to update the lender label, wallet or notes. Replace an untouched future tail only after confirming revised terms. The replacement must conserve principal. The original rows and reason are retained under Restructured.

## Cash, planning and review

The calendar distinguishes planned due dates from posted cash. Home, Plan and Forecast draw from the same remaining installment balances. The payday reserve is a recommendation within those obligations. Avoid creating another savings reservation for the same payments. If a matching unpaid bill was also planned, verify the date and amount, then choose **Use loan schedule only** on the loan. That skips the bill without deleting it. You may restore it if it was a separate obligation.

Old schedules continue to contribute their previous estimates until reviewed. Open **Needs review**, inspect the original loan, and confirm the original terms and ledger matches. Check prior interest and fees manually. Loan and principal entries without a linked contract stay in the ledger and remain available for matching. No opening balance is posted merely because an old vault was upgraded.

Back up the encrypted vault before upgrading. Store the recovery code separately. See [migration](MIGRATION.md), [accounting rules](TECHNICAL_SPECIFICATION.md), [mobile screens](evidence/v2.4/) and [verification](QA_REPORT.md).
