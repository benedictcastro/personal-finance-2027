# Original v1 implementation plan and release gates

Historical design targets. For v2 see [the technical specification](TECHNICAL_SPECIFICATION.md), [migration steps](MIGRATION.md) and [current QA](QA_REPORT.md).

Build in dependency order. Use small reviewed commits; each phase must leave the app usable. Do not represent any phase as completed without evidence.

| Phase | Deliverable | Exit criterion |
|---|---|---|
| 1 | PWA shell, theme, routing, onboarding, encryption, storage | Installable cached shell, safe areas, demo isolation, lock/unlock and migration tests |
| 2 | Journal, accounts, transactions, transfer matching | Fixture control totals, balanced journal, atomic writes, reversal tests |
| 3 | Five polished tabs, payroll, bills, budgets, goals and insights | Complete everyday flows; no overcrowded dashboard; no inert controls |
| 4 | Import and reconciliation | Generic formats working, local PDF preview/password handling, duplicate checks, review inbox; bank format validation status shown |
| 5 | Gmail and automation | Real authorized foreground integration, error handling, optional Apps Script and Shortcuts recipes, private delivery path tested or explicitly pending |
| 6 | Reports, backups, security and performance | Ledger/report agreement, encrypted restore, dependency review, 10k/50k benchmark results |
| 7 | QA and release | CI evidence, build, ZIP, end-user guides, pending real-device/bank gates documented |
| 8 | Owner onboarding | Actual opening balances, authorized Gmail, bank-format samples, real iPhone capture tests; never request passwords or OTPs |

## Testing requirements
- Unit: integer cents, rounding, zero denominator, dates in Asia/Manila, refunds, partial bills, loan principal vs interest, reservations, transfers with fees and unmatched clearing, duplicate vs genuine identical purchases.
- Integration: import twice, overlapping evidence, statement corrections, invalid PDFs, encrypted PDF input, unsupported layout, Gmail MIME attachments, expired/revoked tokens, pagination, quota errors, network interruption, malicious HTML/formula injection, rollback, migration, backup tampering, demo isolation.
- E2E: onboard, enter expense in <3 meaningful interactions after opening Add, wallet detail, sync, review, reconciliation, budget and export, lock and restore, theme and reduced-motion, offline launch, 320/375/390/430px viewport, large text, keyboard and safe-area handling. Automated WebKit is not a substitute for actual iPhone tests.
- Accessibility: keyboard/focus order, screen reader labels, contrast, 44px controls, chart text equivalents, no color-only messages, no horizontal body overflow. Dashboard default limits from specification must be enforced.
- Security: CSP, dependency vulnerabilities/licenses, no secrets in built assets or commits, no private API caching, encryption key/IV correctness, passphrase lock, backup tamper rejection, logs sanitized, no anonymous endpoints, no unwanted mail changes.
- Real integrations: user-authorized Google OAuth, actual message/attachment patterns, sender filters, approved private collector retrieval and consent/revocation. On iPhone, test each bank notification/SMS payload, locked-phone behavior and delivery. For every bank, validate redacted representative statement formats and control totals before claiming support. Report unsupported formats. Do not include actual samples in public source.

## Fixture acceptance
Use fixtures/opening_balances.json and fixtures/source_records.csv. Apply the linked duplicate as evidence only, preserve two separate same-amount purchases, match the two legs of each internal transfer, exclude unknown/failed records from finalized ledger. Use expected_results.json as a control. Test all values in centavos. Fixtures are normalized synthetic inputs, not actual bank statement or email formats.

## Release checklist
- [ ] Build, lint, typecheck and unit/integration/E2E tests run with recorded results.
- [ ] Core app remains functional without Google login or connectivity.
- [ ] No paid requirement, automatic billing activation or mandatory paid service.
- [ ] Actual data never appears in repo/build/demo/logs.
- [ ] All displayed financial values derive from ledger or clearly labeled estimates.
- [ ] Duplicate imports and genuine repeated purchases handled correctly.
- [ ] Encrypted backup roundtrip verified and restore rejects corruption.
- [ ] Five-tab mobile design meets density/accessibility requirements.
- [ ] Google configuration guide and tested/pending integration matrix included.
- [ ] Actual device and real statement gates explicitly identified; no fabricated claims.
- [ ] Full source tree, lockfile, CI, docs, fixtures, release ZIP and checksum provided.

## End-user setup target
Developer configuration is separate from normal user tasks. Supply a browser-only guide for creating the repository, running GitHub Actions, enabling Pages, configuring Google Cloud consent/client ID, optional Apps Script trigger and private capture file, then adding to Home Screen. The owner should only need to unlock, connect Google, select wallets, enter opening balances, run capture tests and set preferences. Do not promise that OAuth/Shortcuts are a single-tap setup: Google permissions and device automation may need manual configuration once. Provide a straightforward fallback and troubleshooting screen. No installation on the company computer.
