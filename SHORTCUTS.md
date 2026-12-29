# iPhone Shortcuts recipes · device tests pending

Use fictional inputs until verified. No shortcut writes into Safari's IndexedDB, asks for bank credentials, sends money or accesses arbitrary app notifications. Available triggers, message bodies, permission prompts and locked execution depend on the iOS version and institution. A filter matching a sender does not prove that text is available.

## Quick cash and statement sharing

- In Shortcuts tap + → Add Action → Open App. Select your installed Finance app if offered. Otherwise use Open URLs with the bare HTTPS installation URL only, or launch the Home Screen icon directly if Safari has a separate vault. Name it Cash. Assign it to Action Button or Back Tap if supported. Unlock, Add → amount → Save entry. No amount, identity or passphrase goes in a URL.
- For a file-based alternative add Ask for Input (Number, PHP), Format Number (two decimals, no grouping, point decimal), Current Date → Format Date (custom yyyy-MM-dd in Manila), and Generate UUID once per genuine purchase. Use Text to create the two lines below, inserting those variables for the example values. Save File to an unshared On My iPhone folder with a unique filename ending in .csv. Reuse that same file on retries. Import as MANUAL into Cash, check the preview and confirm.
- For a statement, create a second shortcut that accepts Files and PDFs in the Share Sheet, then Save File to a private folder with Ask Where to Save enabled. From the bank's supported export or attachment share the original to that shortcut. In Wallets select its wallet → Import statement. Delete temporary copies after verification. If the Share Sheet does not expose a file, use the institution's own supported download.

Example file for one wallet only:

    source_id,date,description,amount,direction,reference,currency
    sample001,2027-01-14,TRANSPORT,75.00,OUT,sample001,PHP

## Eligible SMS, app notifications or mail

1. In Shortcuts → Automation → + select Message with exact sender and a narrow phrase. For mail select Email with sender and subject constraints. Only if offered on your device, try an app-specific notification trigger. The App Opened trigger is not a notification reader. Start with confirmation required.
2. Inspect Shortcut Input with Quick Look **using only test content**. Determine whether it contains the actual body, timestamp and sender or only a title. Test each source separately. Stop if any required field is missing. A website cannot retrieve a missing notification body.
3. Use If and Match Text to reject any passcode, one-time code, PIN, login, password reset, promotion, decline, failure or unrelated message before saving. Whitelist one verified template at a time. Extract exactly one known PHP transaction amount, transaction date, direction, a non-sensitive category word and stable transaction reference. If ambiguous, stop and use manual review. Use the bank reference or a stable event identifier from the original data. Never deduplicate by date and amount alone. Strip names, balances, account details, links and free-form bodies.
4. Create the CSV above using those variables, including the original Manila event date. Use separate private folders for each institution. Save without overwriting existing captures. Import as SMS, select the correct wallet and review. No public endpoint is needed.
5. Optional self-mail requires explicit owner choice. In a test automation use Send Email from your own approved address to your own Gmail, with a dedicated subject and Gmail filter/label. Send only a single plain-text line as shown below. Configure the exact sender, label and corresponding wallet in the app. Use **one wallet per sender**. The template is PHP only. For each wallet-specific category rule the app can post matching structured messages at sync. Keep rules off until testing. Generic mail stays provisional. The category field should use letters, spaces, underscore or hyphen and the reference 6–64 letters, digits, underscore or hyphen. Use a stable unique reference, never a password. Remove signatures. Self-sent messages without suitable authentication headers will be skipped.

    PF2027|2027-01-14|OUT|75.00|Transport|sample001

6. Confirm the input and file or mail destination, then test device unlocked and locked, network loss, retry and duplicate import. Verify amounts, routing and review state in the installed app. Enable Run Immediately or turn off Show Compose Sheet only if available and intentional. Recheck after iOS and template changes. If unreliable, keep private Files import.
7. For optional reminders create an Add New Reminder action with a neutral provider label and due date matching the bill. It cannot see settlement status. Delete or update reminders separately. Disable automations in Shortcuts, delete captures, empty trash and revoke mail access as appropriate.

| Trigger | MariBank | GCash | GoTyme | Metrobank |
|---|---|---|---|---|
| SMS body, event timestamp and locked execution | Pending | Pending | Pending | Pending |
| App notification title, body and locked execution | Pending | Pending | Pending | Pending |
| Email or Files delivery and retry on device | Pending | Pending | Pending | Pending |
