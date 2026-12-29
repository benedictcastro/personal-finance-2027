# Integration status · v1.0

| Capability | Implemented and tested locally | Remaining gate or fallback |
|---|---|---|
| Local encrypted vault | Web Crypto, authenticated restore, lock, offline reload in Chromium and desktop WebKit | Home Screen storage, Files downloads, keyboard and eviction on a physical iPhone |
| Gmail foreground | Google Identity Services popup, read-only REST list/metadata/full/attachments, pagination, MIME decoding, bounded search, retries, three-day overlap and stable message IDs. Simulated consent and API tests | Personal Cloud project, real restricted-scope consent, valid sender headers, token renewal, popup and revoke on iPhone. No real mailbox accessed |
| Scheduled capture | Optional owner Apps Script source, syntax checked. Gmail metadata to private Drive CSV | Live smoke test, quotas and manual Files retrieval pending. No automatic Drive Picker retrieval |
| SMS/notification/Files | Recipes and synthetic structured text parser | Every trigger, original payload, privacy setting, lock state, Files delivery and authorization requires physical testing |
| Direct bank APIs | Disabled future read-only interface | No verified universal free access. Manual statement export or eligible alerts only |
| GitHub | [Published app](https://benedictcastro.github.io/personal-finance-2027/), verified online and offline from the repository subpath | See [workflow history](https://github.com/benedictcastro/personal-finance-2027/actions) for the latest verification and Pages deployment results |

## Institution format register

| Account | Primary source to validate | Status and fallback |
|---|---|---|
| MariBank | Official downloaded statement | Unverified, use generic mapping or manual entry |
| GCash | Requested history, possibly encrypted PDF | Unverified, local text extraction or manual entry |
| GoTyme | Official export, excluding pocket overlap | Unverified, use generic mapping per wallet |
| Metrobank | Enrolled eSOA or history, payroll detail | Unverified, map statement and verify payroll category |
| Cash | Cash count and manual record | Manual, optional Shortcut requires device testing |

The four institution adapters select the generic header mapper and are flagged unvalidated. No real bank layout, notification, email template or balance feed is certified. Supply redacted representative examples privately and compare opening, closing, movement, dates, reversals, fee rows, duplicate alerts and control totals independently for each variant. Never commit real samples.

## Boundaries

The foreground search starts with 30 days, then uses a three-day overlap against last success. Re-saving a sender restarts the bounded scan. Use original statements for earlier coverage. Each sender is limited to 500 messages and 25 MB of selected MIME data per scan. The cursor advances only after all filters and the encrypted draft succeed. There is no Gmail history-ID dependency. Live connectivity is required. The alert date can be the message receipt date. Discarded, skipped or unavailable evidence can cause gaps. Gmail-only evidence normally requires confirmation. The defined PF2027 Shortcut template with a wallet-specific matching rule is eligible for posting. No source can be trusted as a live balance.

Private collection is independent of the phone. Drive files must be imported manually. The phone never polls in the background after closing. Multiple sending addresses are supported, one wallet mapping per sender. If one sender covers multiple accounts, avoid automating ambiguous transactions. Google testing mode, quotas and ID restrictions can stop sync. Do not activate billing.
