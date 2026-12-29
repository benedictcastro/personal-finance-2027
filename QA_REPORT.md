# Local release verification · 1.0.0

**Result.** The production build passed local automated checks. For current CI and publication status, check the repository’s [Actions runs](https://github.com/benedictcastro/personal-finance-2027/actions) and Pages deployment environment. Production bank formats, live Google authorization and physical devices remain unverified.

## Published site verification

[GitHub Actions verification](https://github.com/benedictcastro/personal-finance-2027/actions/runs/52461713107) passed 15 unit and integration tests and 14 browser scenarios. [Pages deployment](https://github.com/benedictcastro/personal-finance-2027/actions/runs/52461793887) published the static build from gh-pages. The [live installation](https://benedictcastro.github.io/personal-finance-2027/) returned HTTP 200 with HTTPS enforced. The published files matched the local build byte for byte, including the manifest, service worker, scripts, PDF worker, styles, art and icons.

In fresh 390 × 844 Playwright contexts, Chromium and WebKit each loaded the hosted demo, registered the scoped service worker, went offline, reloaded and displayed the expected fictional balance. The first Chromium test lacked the cloud proxy certificate. The successful rerun used the environment’s existing certificate authorities in a disposable browser profile with HTTPS verification enabled. No personal data or Google authorization was involved.

## Reproduction and evidence

Debian 13, Node 24.22.3, npm 11.19.1. Versions are in package-lock.json. Run in the repository. The clean install check used a separate directory containing just the manifests. The main development checkout supplied the production build and tests.

| Command | Observed result |
|---|---|
| npm ci | 155 packages installed in clean dependency check |
| npm audit --audit-level=high | 0 reported vulnerabilities. Lockfile declarations and runtime license texts in THIRD_PARTY_NOTICES.md. This is not an independent security audit |
| npm run lint | Passed |
| npm run typecheck | Passed |
| npm test and npx vitest run tests/unit.test.ts --reporter=verbose | 15 passed, 0 failed |
| npm run build | Passed, Vite and service worker generator. Production JS, PDF and tabular workers built |
| npx playwright install webkit chromium then npm run e2e | 14 passed, 0 failed, seven scenarios per engine |
| node tests/subpath.mjs | Passed in Chromium. Offline demo opened at /personal-finance-2027/ with 11 scoped static cache URLs |
| node --check < collector/Code.gs | Passed JavaScript syntax check only |
| cd fixtures && sha256sum -c SHA256SUMS | All fictional fixture files matched |
| bash release.sh | Generates complete git archive plus dist, embedded file checksums, archive integrity check and external SHA-256 |

See evidence/checks.txt, unit.txt, mobile.txt, subpath.txt and install-audit.txt. No customer data used.

## Fixture results

All 18 synthetic sources processed. Wallet closing amounts in PHP were MariBank 25,002.35, GCash 2,600.00, GoTyme 7,750.00, Metrobank 27,385.00 and Cash 1,915.00. Recorded cash 64,652.35, income 12,502.35, expenses 1,700.00, surplus 10,802.35, loan liability 8,000.00, net worth 56,652.35. Two paired transfers, one additional evidence record, two separate identical purchases, one review and one rejected record. Electricity settled and Internet unpaid. Reimport change zero. Journal entries balanced. The program compares integer centavos with every control in expected_results.json.

Unit checks also covered precision, Manila rollover, zero income, splits, over-reservation, clearing, partial accrual settlement, corrected and overlapping evidence, verified locks, reversals, migration, invalid snapshots, wrong password, random IVs, tamper rejection, formula protection, HTML handling, structured Shortcut parsing, simulated Gmail pagination and MIME attachments, 401/403/429 and retry after network failures. The benchmark scanned 10,000 synthetic records in approximately 4.15 ms and validated 50,000 entries (8,828,285 JSON bytes) in Node. No 50,000-entry end-to-end encrypted storage, import latency or actual iPhone performance claim.

## Render and interaction checks

The requested Playwright suite ran against the built app at http://127.0.0.1:4173/. The local Browser extension's Node REPL tool was unavailable. Scripted Playwright supplied repeatable Chromium and WebKit coverage. The demo test checked the page title, meaningful content, clean console and no page errors, five controls, three recent rows and no horizontal body overflow at 320, 375, 390, 430 and 1024 CSS pixels. Reduced motion was enabled. A 320-pixel enlarged-text Home check also passed. The suite exercised the following paths.

- Welcome → demo → review → skip → exit, with owner storage unchanged.
- Create vault → Add → amount and save → Cash → compare actual → Settings → dark theme → download backup → lock → restore → offline reload → unlock. The negative synthetic cash amount persisted.
- CSV then equivalent XLSX → preview → confirm once and verify no new rows on repeat. Unsupported PDF safely rejected and password-protected fictional PDF text recovered.
- Transfer with a fee → edit fee → reverse → verify cash → reject backdated expense with no change. Budget creation and CSV download passed.
- Simulated Google popup and Gmail requests → pending evidence without a ledger posting. No personal mailbox, real OAuth token or production client used. The mock test blocks service workers for deterministic interception. Offline worker tests are separate.

Visual comparison used the two-screen concept and the rendered 390×844 WebKit screenshots in evidence/welcome.png and evidence/home.png. Checked the terrace art and background blend, native type hierarchy, green balance gradient, orange Add button, rounded white wallet strip, activity density and five-tab order. Removed an upper blank band, tightened row spacing to expose the third activity and increased navigation opacity. The concept's sample bank names, arbitrary amounts and sync claim were replaced with the requested accounts, actual fixture results and explicit offline demo status. Above-the-fold copy adds passphrase recovery guidance and a demo exit. Functional controls are native HTML. No physical device or exact pixel identity is implied.

## Failures and remaining checks

- Initial npm cache location was unavailable. A writable workspace cache succeeded. WebKit lacked Linux runtime libraries. Local Debian packages supplied them in the browser bundle. PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 was used for the local helper-library layout. CI uses normal Playwright installation with dependencies.
- An initial Cash selector ignored its verification subtitle. Switching to the accessible button name fixed both engines. A stale Vite preview process lock required --bypass-lock on a strict dedicated test port. Mock Google routing initially failed under WebKit with a service worker. Isolating the synthetic route fixed this. Real OAuth with the installed worker still requires an owner test. Early lint findings on control-character syntax, unused handlers and browser globals were corrected before rerunning.
- This report records local checks. Verify remote publication separately by opening the Pages deployment URL and testing a first launch from Safari.
- Pending real iPhone checks include installation, VoiceOver, keyboard and safe areas, large text throughout dialogs, idle lock, Files downloads, power interruption, eviction, heavy storage, and bank-specific notification delivery. Google consent, token expiry and revocation, private collector, actual bank formats and Excel LTSC 2021 opening require live validation. No automatic Drive retrieval, OCR, payment service or continuous closed-app sync. Use manual statement import and reconciliation until each path is validated.
