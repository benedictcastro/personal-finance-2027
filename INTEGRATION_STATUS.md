# Integration status · v2.4

| Capability | Implemented and tested locally | Remaining gate or fallback |
|---|---|---|
| Local encrypted vault | Web Crypto, authenticated restore, lock, offline reload in Chromium and desktop WebKit | Home Screen storage, Files downloads, keyboard and eviction on a physical iPhone |
| Gmail foreground | Google Identity Services popup, read-only REST list/metadata/full/attachments, pagination, MIME decoding, bounded search, retries, three-day overlap and stable message IDs. Simulated consent and API tests | Personal Cloud project, real restricted-scope consent, valid sender headers, token renewal, popup and revoke on iPhone. Live app authorization and end-to-end sync remain unverified |
| Scheduled capture | Optional owner Apps Script source, syntax checked. Gmail metadata to private Drive CSV | Live smoke test, quotas and manual Files retrieval pending. No automatic Drive Picker retrieval |
| SMS/notification/Files | Recipes and synthetic structured text parser | Every trigger, original payload, privacy setting, lock state, Files delivery and authorization requires physical testing |
| Direct bank APIs | Disabled future read-only interface | No verified universal free access. Manual statement export or eligible alerts only |
| GitHub | [Published app](https://benedictcastro.github.io/personal-finance-2027/), verified online and offline from the repository subpath | See [workflow history](https://github.com/benedictcastro/personal-finance-2027/actions) for the latest verification and Pages deployment results |

## Upgrade boundaries

Version 2 is published at the same URL as v1. See [verification results](QA_REPORT.md) and [upgrade instructions](MIGRATION.md). Tests used fictional records without access to private financial accounts.

| Capability | Available in this build | Remaining checks |
|---|---|---|
| Bank identity | Four institution icons and a cash symbol work offline. Wallet options accept a local PNG, JPEG or WebP | See [sources and trademark notices](THIRD_PARTY_NOTICES.md). The icons identify accounts and do not establish bank connectivity |
| Receipt capture | Local manual entry with image attachment and local text PDF extraction | OCR for image receipts or scans is unavailable. No image is transmitted for recognition |
| Dictation, calendar and notifications | Text drafts, in-app calendar and reminders | Device dictation depends on keyboard settings. No app microphone, calendar export, push or Siri integration |
| History and reporting | Offline category, date, status, wallet and source filters, report summary and journal CSV | Check Files, print and assistive technologies on the target phone |

## Receipt filters

The following receipt templates are supported for review. Only add an exact sender after checking the original message in your mailbox. Save one sender per filter with the corresponding wallet. Keep the web client ID in the encrypted vault and never supply a client secret.

| Wallet | Exact sender | Recognized receipt |
|---|---|---|
| Metrobank | `ebanking@metrobank.com.ph` | Successful InstaPay and Send Money notices. Processing notices are skipped. |
| GCash | `no-reply@gcash.com` | Bills Pay Receipt, including the fee |
| GCash | `noreply-banktransfer@gcash.com` | Bank Transfer, including the fee |

Confirm the suggested category, destination, amount and date. For transfers between your own wallets, choose Transfer and separate any fee from the principal so the fee is counted once. The same Gmail message is ignored on another sync. A new message with an existing wallet and reference is flagged for review. Unrecognized formats need manual verification. These filters do not provide balances or complete transaction histories.

## Institution format register

| Account | Primary source to validate | Status and fallback |
|---|---|---|
| MariBank | Official downloaded statement | Unverified, use generic mapping or manual entry |
| GCash | Requested history, possibly encrypted PDF | Unverified, local text extraction or manual entry |
| GoTyme | Official export, excluding pocket overlap | Unverified, use generic mapping per wallet |
| Metrobank | Enrolled eSOA or history, payroll detail | Unverified, map statement and verify payroll category |
| Cash | Cash count and manual record | Manual, optional Shortcut requires device testing |

The four institution adapters select the generic header mapper and are flagged unvalidated. The receipt filters above do not validate any statement layout or balance feed. Supply redacted representative examples privately and compare opening, closing, movement, dates, reversals, fee rows, duplicate alerts and control totals independently for each variant. Never commit real samples.

## Boundaries

The foreground search starts with 30 days, then uses a three-day overlap against last success. Re-saving a sender restarts the bounded scan. Use original statements for earlier coverage. Each sender is limited to 500 messages and 25 MB of selected MIME data per scan. The cursor advances only after all filters and the encrypted draft succeed. There is no Gmail history-ID dependency. Live connectivity is required. The alert date can be the message receipt date. Discarded, skipped or unavailable evidence can cause gaps. Gmail-only evidence normally requires confirmation. The defined PF2027 Shortcut template with a wallet-specific matching rule is eligible for posting. No source can be trusted as a live balance.

Private collection is independent of the phone. Drive files must be imported manually. The phone never polls in the background after closing. Multiple sending addresses are supported, one wallet mapping per sender. If one sender covers multiple accounts, avoid automating ambiguous transactions. Google testing mode, quotas and ID restrictions can stop sync. Do not activate billing.
