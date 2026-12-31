# Personal Finance 2027 · 2.4

[Current live installation](https://benedictcastro.github.io/personal-finance-2027/) · [Install on iPhone](#install-and-first-use) · [GitHub Actions](https://github.com/benedictcastro/personal-finance-2027/actions)

iPhone-first, single-user PHP ledger in Asia/Manila. Offline after installation. There is no finance server, payment initiation, bank login, telemetry, paid aggregator or required Google account. Never add personal files, tokens, real balances or mail samples to Git. **Do not use real balances until you have tested unlock, backup, restore and offline launch on your device.**

[User guide](USER_GUIDE.md) · [Connection status](INTEGRATION_STATUS.md) · [Shortcuts](SHORTCUTS.md) · [Security](SECURITY.md) · [Privacy](PRIVACY.md) · [Test results](QA_REPORT.md) · [Implementation](IMPLEMENTATION_PLAN.md)

## Loan management

Open **Plan → Debts & cards**. Choose Existing loan for prior agreements or New loan for new borrowing. Save a preview without posting, confirm actual proceeds, allocate payments and review the remaining schedule. [Loan guide](LOAN_MANAGEMENT.md) · [Mobile screens](evidence/v2.4/) · [Upgrade notes](MIGRATION.md)

Back up before updating. On the old PIN screen choose **Forgot PIN? → Export encrypted vault**. Keep the recovery code separately. The app upgrades to schema 5 at first unlock. Review flagged contracts before relying on the new breakdown.

## Using the keypad

Version 2.4 uses the same installation and storage as earlier releases. Close all app windows and reopen the existing installation online. If the previous version still appears, allow the update to download and reopen the app again. Keep your website data. Read [migration and rollback](MIGRATION.md) before upgrading. If you already use a PIN, tap the same four digits on the keypad. The last digit unlocks the vault automatically. Use **Forgot PIN?** for encrypted export or recovery.

For older passphrase vaults, choose **Export encrypted vault** before unlocking. Enter your current passphrase once and set a four-digit PIN. All subsequent unlocks require only that PIN. Go to **Settings → Encrypted backup** and store the new recovery code separately from the downloaded file. No owner vault or bank data is included.

Use Node 24 with npm ci, npm run build and npm run preview. Open the local URL reported by Vite and choose Explore demo for an isolated fictional session. Use the verified dist folder only on trusted HTTPS hosting or localhost. Avoid sharing a preview origin with private records.

- Home shows current recorded funds and month-specific flows. Use its gear for Settings and its eye for privacy.
- Wallet offers a grid, list, grouping, long press and keyboard ordering. The four institution icons and the cash symbol work offline. You can replace them with local images.
- Add supports a calculator-style keypad, reviewable sentence drafts and repeat templates.
- Plan combines bills, expected pay, subscriptions, goals, loans, cards, receivables, notes, forecasts and reports. Schedule daily, weekly, twice-monthly or monthly payments. Each actual payment still requires a ledger entry.
- History offers date, wallet, category, source and status filters with a calendar and journal export.

See [the PIN screen](evidence/v2.3/unlock.png), [fictional screens](evidence/v2.1/) and [QA](QA_REPORT.md) for the verified scope.

## Updating this installation

The original site publishes from the root of the dedicated gh-pages branch. After owner approval, merge reviewed changes to main. After verification, the workflow updates the generated files on gh-pages, requests a Pages rebuild and checks the published revision in version.txt. Keep unrelated files out of the generated assets folder. GitHub enforces its environment rules on the Pages branch. No personal token is needed. For repositories configured for custom Actions deployment instead, the workflow uses the official Pages artifact and deployment actions.

## Browser-only deployment

The original deployment is already online. If you use the published app, skip to Install and first use. These instructions are for hosting a separate copy. A downloaded ZIP must be extracted first. GitHub will store a ZIP unchanged if you upload the archive itself.

1. Create a dedicated repository named personal-finance-2027 with default branch main. Keep source private unless you deliberately choose to publish it. Free Pages on a personal free plan requires public source. The workflow skips deployment for private repositories. Do not upgrade, activate billing or enable paid minutes. Private Actions runs consume any included allowance. Check budgets before enabling Actions.
2. Before choosing Pages, read SECURITY.md about shared origins. Choose an account or domain hosting only code you trust. The published app is publicly reachable. Anyone can create their own local vault. Your vault is never in the published build.
3. Extract Personal_Finance_2027_v2.4.zip in Files or on a trusted computer. At the repository root, choose Add file → Upload files (or the empty repository upload link). Drag the contents, preserving folders. Include src, public, tests, fixtures, collector, docs, package manifests and all config files. Exclude dist, the root SHA256SUMS and any ZIPs. Confirm package.json appears at root. On an existing copy, back up the vault first, use a new branch, replace corresponding files and review obsolete files before merging. Preserve unrelated work.
4. For hidden files suppressed by the browser, use Add file → Create new file. Enter the exact path and paste the extracted text for .gitignore and .prettierrc. Create .github/workflows/pages.yml the same way, last. Alternatively open github.dev with the period key, drag the extracted project files into Explorer, then commit and push from Source Control. Confirm GitHub shows the workflow under Actions.
5. For a public Pages deployment select Settings → Pages → Build and deployment → Source → GitHub Actions. Enable Actions for this repository. Run Actions → Verify and deploy → Run workflow → main. On a public repository a push to main also runs the workflow. Wait for both jobs to succeed. The release artifact contains the ZIP and its external checksum. Use the exact HTTPS link from the deploy job or Pages settings. Never upload a backup to this site.
6. For a private copy, the verify job still creates a release when Actions is enabled. To host elsewhere use only the contents of dist on an isolated, trusted HTTPS static origin with .mjs served as JavaScript. Local file:// and opening index.html inside Files do not install a PWA. The site uses relative assets and supports a repository subpath. Do not switch origins without a backup.

## Install and first use

Open the final site in regular iPhone Safari. Tap Share → Add to Home Screen → enable Open as Web App if offered → Add. Launch from that icon while online and allow the first load to finish. Use the installed icon consistently. Safari tabs and multiple installations can have separate storage. In Explore demo try adding cash, check totals, then exit. Use airplane mode and reopen the installed app to verify offline availability.

Create a unique four-digit PIN. Save the recovery code from Settings → Encrypted backup in a password manager. There is no reset service. In Wallet, select each wallet → Opening balance. Use start-of-day figures and only later activity. Enter the actual date, optionally January 1, 2027 once reached. No opening amounts are assumed. Configure Settings → Appearance & preferences and Plan → Bills, Payday, Savings and Budgets. Save a copy via Settings → Encrypted backup. Test Restore backup on a separate empty installation. Retain multiple encrypted backups in private storage. See USER_GUIDE.md for recovery and daily use.

## Gmail setup (optional)

1. In console.cloud.google.com create a project without billing. Stop if payment is requested. Enable Gmail API in APIs & Services → Library. Under Google Auth Platform configure branding, audience and support contact. For personal Gmail use External, Testing and add your own address as test user. Add https://www.googleapis.com/auth/gmail.readonly under Data Access. This is a **restricted** scope granting mailbox-wide read access, even though this app requests only filtered records. Google may require verification for publication, limit testing or require renewed consent. Use only with your own account. Do not circumvent warnings or consent.
2. Clients → Create client → Web application. Authorized JavaScript origins must match the installed app's HTTPS scheme, hostname and port exactly. For a project Pages site use https://YOUR-ACCOUNT.github.io without the repository path or trailing slash. Do not put any client secret in the PWA. No redirect URI or backend is required by this popup token flow. The example JSON is guidance only.
3. Inspect redacted examples privately. In Gmail create narrow labels for eligible notices. In the app open Settings → Gmail. Enter the public web client ID, exact verified sender, optional label without spaces and wallet. Add or update sender. Repeat for each distinct sender (up to eight). Changing filters resets the 30-day scan and disconnects local authorization. Additional sender rows can be removed. Forget settings removes all. Approve only senders you trust and exclude marketing, resets and one-time codes.
4. Tap Load Google sign-in then Connect Gmail. Allow the popup, check the account and scope, and authorize in Google's UI. ChatGPT's Gmail connection cannot be reused. The foreground scan starts after consent. Reconnect after lock, relaunch or expiry. Resume/online events can sync during an unlocked session with a valid token. Tap Sync now to retry. Check skipped counts, estimated receipt dates and the review inbox. Import attachments from the Gmail panel before locking. For older attachments or missed records use Files. No automatic background Safari task is assumed.
5. Test with a fictional eligible message. Verify who sent it, amount, direction, date and wallet. Re-run and confirm no duplicate. Remove access via Disconnect & request revocation while connected, then verify under myaccount.google.com/connections. Forget settings and independently remove the optional collector. Removing access leaves local entries intact.
6. For quota limits wait and retry later. For an origin mismatch compare the origin shown by Settings with Google Cloud. Check authorized test user, clock, popup controls, sender, label and Gmail authentication headers. Missing, failed, promotional, unsigned and suspicious messages can be excluded. Reconcile all wallets even if the last sync succeeded. Follow collector/README.md for a separate private manual-delivery option.

## Development and releases

The owner needs no developer tools. Maintainers can use Node 24 and npm ci, npm run dev, npm run typecheck, npm run lint, npm test, npm run build, npx playwright install --with-deps chromium webkit and npm run e2e. Build creates dist and a hash-versioned shell worker. From a clean committed checkout with a fresh build, bash release.sh packages tracked files and dist. Compare the external SHA-256, then verify SHA256SUMS inside the extracted archive. Review THIRD_PARTY_NOTICES.md and the pinned lockfile before upgrades.
