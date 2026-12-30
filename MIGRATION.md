# Upgrading and recovering the local vault

## Before updating

1. Open the existing installed app from the usual Home Screen icon. Check the installation, last activity and wallet totals. In Settings choose Encrypted backup. Verify the file in Files. Keep two private copies and your passphrase. Never send this file to GitHub, a chat or a support ticket.
2. Restore a copy in a separate trusted browser profile using a verified build. Compare every wallet and pocket, paid bills, savings, verified dates, review items, evidence and audit history. Use fictional data for shared previews.
3. Keep the same HTTPS origin and path. Do not remove the icon, clear website data or switch Pages sources during rollout. Close every window of the app before reopening it online. Allow the new service worker to take control. A second launch may be required.
4. On the v2.1 unlock screen choose **Export encrypted vault** before the first unlock. This downloads the current stored envelope without opening or modifying it. Label it with the date and keep it private.

## First unlock

The app authenticates the existing envelope and converts older records in memory. App v1 stored schema 2. Schema 1 first gains missing statement and batch arrays. Schema 2 gains empty arrays for series, debts, notes, custom categories and templates. Schema 3 (v2.0) upgrades to schema 4. Existing loan and card terms keep their monthly cadence. Existing bill and payday intervals retain their unit, step, anchor, identifiers, skipped dates and payment links. The app recognizes one-day, seven-day and one-month intervals directly. Other interval lengths continue unchanged. Wallet order, identifiers, balances, posting dates, settings, evidence, verification locks and audit events stay intact. No salary, opening amount, debt or new bank account is inferred. Unallocated historical loan and card entries stay in consolidated reports until explicitly linked.

Validation precedes replacement. One IndexedDB transaction compares the previous IV, writes the new encrypted envelope and reads it back. A mismatch aborts the transaction. The app waits for commit before showing the migrated ledger. Another unlock uses schema 4 directly. A wrong passphrase, malformed data, future version or failed write must leave the old envelope in place. Record totals privately and compare again after closing and reopening offline. Save and test a new v2.1 backup separately.

## Recovery and rollback

- If the vault appears absent, stop. Check the original installation and browser profile before creating any vault. Check space and close stale tabs. Never clear site data to fix an error.
- For an error, keep the encrypted original. Try another trusted copy using the original passphrase in an isolated installation. If validation fails, investigate a redacted reproduction. Do not edit ciphertext or change a version field.
- To replace a vault intentionally, lock it, export the existing encrypted copy, choose Restore backup, select the file, supply its original passphrase and review the replacement confirmation. Restores replace the entire ledger. There is no automatic merge.
- Older versions cannot open a schema 4 backup. First preserve a v2.1 backup and any v2.1 activity. Prefer a forward repair. To return to an earlier version, test a trusted build of the previous revision and a verified pre-upgrade backup in a separate installation. Compare any later activity and explicitly reconcile it before switching. Retain the v2.1 copy. Never overwrite a newer vault as part of a deployment.
