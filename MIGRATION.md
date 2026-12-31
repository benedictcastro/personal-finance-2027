# Upgrading and recovering the local vault

## Upgrade to loan contracts

Export and test an encrypted copy **before first unlock**. For PIN users, choose Forgot PIN? → Export encrypted vault. Confirm that you have saved the recovery code from Settings. No user data is in the deployed application or source archive.

Version 2.4 validates and upgrades schema 4 to schema 5 on a private copy. The vault envelope, key derivation, PIN binding and database name are unchanged. The only changes to existing account data on schema upgrade are the schema version and review flags on legacy loans. Previously configured rolling reminders may extend as before. The same prior-IV comparison and readback protect the write.

Inspect **Needs review** and compare the old ledger with the loan agreement. A prior loan keeps its ID and existing estimate pending review. Select it, confirm the original principal, reuse its receipt and select all linked repayments. Match separate charge entries deliberately. Conversion retains the old terms for reference. If several receipts share a single legacy account, review and separate them in History before conversion. Reopen verified periods only after checking the original statement. No receipt is guessed or posted during migration.

## Already using a PIN

The v2.4 number pad accepts your existing PIN and uses the same vault and recovery code. Keep the original installation and website data. After installing the update, tap your four digits to unlock. If you see a setup prompt unexpectedly, stop and check which browser or Home Screen installation you opened. Use **Forgot PIN?** for encrypted export and restore.

## Upgrading a passphrase vault

1. Open the existing installed app from the usual Home Screen icon. Check the installation, last activity and wallet totals. In Settings choose Encrypted backup. Verify the file in Files. Keep two private copies and your passphrase. Never send this file to GitHub, a chat or a support ticket.
2. Restore a copy in a separate trusted browser profile using a verified build. Compare every wallet and pocket, paid bills, savings, verified dates, review items, evidence and audit history. Use fictional data for shared previews.
3. Keep the same HTTPS origin and path. Do not remove the icon, clear website data or switch Pages sources during rollout. Close every window of the app before reopening it online. Allow the new service worker to take control. A second launch may be required.
4. On the v2.4 passphrase conversion screen choose **Export encrypted vault** before the first unlock. This downloads the current stored envelope without opening or modifying it. Label it with the date and keep it private.

## First unlock with a passphrase

Enter the current passphrase once, choose and confirm a unique four-digit PIN and tap **Set PIN and unlock**. The PIN works only in this installation. Keep the original passphrase with your private records for older exports.

The app authenticates the existing envelope and converts older records in memory. App v1 stored schema 2. Schema 1 first gains missing statement and batch arrays. Schema 2 gains empty arrays for series, debts, notes, custom categories and templates. Schema 3 (v2.0) upgrades to schema 4. Existing loan and card terms keep their monthly cadence. Existing bill and payday intervals retain their unit, step, anchor, identifiers, skipped dates and payment links. The app recognizes one-day, seven-day and one-month intervals directly. Other interval lengths continue unchanged. Wallet order, identifiers, balances, posting dates, settings, evidence, verification locks and audit events stay intact. No salary, opening amount, debt or new bank account is inferred. Unallocated historical loan and card entries stay in consolidated reports until explicitly linked.

Validation precedes replacement. One IndexedDB transaction compares the previous IV, writes a new encrypted envelope and PIN lock and checks both before committing. A mismatch aborts the transaction. The app waits for commit before showing the migrated ledger. Another unlock uses schema 5 directly. A wrong passphrase, malformed data, future version or failed write must leave the old envelope in place. Record totals privately and compare again after closing and reopening offline. Open **Settings → Encrypted backup**, save the recovery code in a password manager and download a new backup. Verify both in a separate browser profile.

## Recovery and rollback

- If the vault appears absent, stop. Check the original installation and browser profile before creating any vault. Check space and close stale tabs. Never clear site data to fix an error.
- For an error, keep the encrypted original. Try another trusted copy using the matching recovery code or original passphrase in an isolated installation. If validation fails, investigate a redacted reproduction. Do not edit ciphertext or change a version field.
- To replace a vault intentionally, lock it, export the existing encrypted copy, choose Restore backup, select the file, enter its recovery code (original passphrase for older files), set a PIN and review the replacement confirmation. Restores replace the entire ledger. There is no automatic merge. After restore, save the newly generated recovery code and a fresh backup. If you forget the PIN but have the matching recovery code, export from the lock screen and restore that file to set a new PIN.
- Versions before 2.4 cannot open schema 5. First preserve a v2.4 backup and any v2.4 activity. Prefer a forward repair. To return to an earlier version, test a trusted build of the previous revision and a verified pre-upgrade backup in a separate installation. Compare any later activity and explicitly reconcile it before switching. Retain the v2.4 copy. Never overwrite a newer vault as part of a deployment.
