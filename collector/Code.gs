// Optional, owner-only Apps Script. No web app or external endpoint.
const props = PropertiesService.getScriptProperties()
function settings() {
  const s = props.getProperties()
  if (
    !/^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(s.SENDER) ||
    !/^[\w/-]+$/.test(s.LABEL) ||
    !['MARIBANK', 'GCASH', 'GOTYME', 'METROBANK'].includes(s.WALLET)
  )
    throw Error('Set SENDER, LABEL and WALLET in Script properties')
  return s
}
function retry(fn) {
  for (let i = 0; i < 3; i++) {
    try {
      return fn()
    } catch (e) {
      if (/quota|rate limit|permission|auth/i.test(String(e)) || i === 2)
        throw Error('Collector paused this run. Check quota and authorization.')
      Utilities.sleep(1000 * 2 ** i)
    }
  }
}
function run() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(1000)) return
  try {
    const s = settings()
    const now = Date.now()
    const after = (Number(s.CURSOR) || now - 30 * 86400000) - 86400000
    const file = s.FILE
    let csv = 'source_id,date,description,amount,direction,reference,currency\n'
    if (file) {
      const meta = Drive.Files.get(file, { fields: 'shared,trashed,ownedByMe' })
      if (meta.shared || meta.trashed || !meta.ownedByMe) throw Error('Check private file access')
      csv = Drive.Files.get(file, { alt: 'media' }).getDataAsString()
      if (!csv.startsWith('source_id,')) throw Error('Check file format')
    }
    const seen = new Set(csv.split('\n').map((line) => line.split(',')[0]))
    let pageToken,
      skipped = 0,
      pages = 0
    do {
      if (++pages > 5) throw Error('Narrow sender label. Cursor unchanged.')
      const page = retry(() =>
        Gmail.Users.Messages.list('me', {
          q:
            'from:' +
            s.SENDER +
            ' label:' +
            s.LABEL +
            ' after:' +
            Math.floor(after / 1000) +
            ' -category:promotions -subject:(OTP OR password OR verification OR failed)',
          maxResults: 50,
          pageToken,
        })
      )
      for (const m of page.messages || []) {
        if (seen.has('gmail:' + m.id)) continue
        const msg = retry(() =>
          Gmail.Users.Messages.get('me', m.id, {
            format: 'metadata',
            metadataHeaders: ['Subject', 'From', 'Authentication-Results'],
          })
        )
        const header = (k) =>
          (msg.payload.headers.find((h) => h.name.toLowerCase() === k) || {}).value || ''
        const from = header('from')
          .replace(/^.*<([^<>]+)>$/, '$1')
          .trim()
          .toLowerCase()
        const subject = header('subject')
        if (
          from !== s.SENDER.toLowerCase() ||
          !/^mx\.google\.com;[\s\S]*\bdmarc=pass\b/i.test(header('authentication-results')) ||
          /password|otp|one.time|promo|failed|reset|passcode|verification|declined/i.test(subject)
        ) {
          skipped++
          continue
        }
        const date = Utilities.formatDate(
          new Date(Number(msg.internalDate)),
          'Asia/Manila',
          'yyyy-MM-dd'
        )
        const amounts = subject.match(/(?:PHP|₱)\s*[\d,]+(?:\.\d+)?/gi) || []
        const amount = amounts.length === 1 ? amounts[0].replace(/PHP|₱|\s|,/gi, '') : ''
        const direction = /credited|received/i.test(subject)
          ? 'IN'
          : /paid|debited/i.test(subject)
            ? 'OUT'
            : ''
        csv += ['gmail:' + m.id, date, 'Email alert', amount, direction, '', 'PHP'].join(',') + '\n'
        seen.add('gmail:' + m.id)
      }
      pageToken = page.nextPageToken
    } while (pageToken)
    if (seen.size > 2002) throw Error('Queue full. Import, verify, then purge. Cursor unchanged.')
    const data = Utilities.newBlob(csv, 'text/csv', 'Capture-' + s.WALLET + '.csv')
    if (file) Drive.Files.update({}, file, data)
    else props.setProperty('FILE', Drive.Files.create({ name: data.getName() }, data).id)
    props.setProperties({
      CURSOR: String(now),
      STATUS: 'Success. Skipped ' + skipped + '; rows ' + (seen.size - 2),
    })
  } catch (e) {
    props.setProperty('STATUS', 'Failed. Check permissions, limits or file. Cursor retained.')
    throw Error('Collection failed. Check queue, configuration and quotas.')
  } finally {
    lock.releaseLock()
  }
}
function pause() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'run')
    .forEach((t) => ScriptApp.deleteTrigger(t))
}
function enable() {
  settings()
  pause()
  run()
  ScriptApp.newTrigger('run').timeBased().everyMinutes(30).create()
}
function purgeAfterVerification() {
  pause()
  const id = props.getProperty('FILE')
  if (id) Drive.Files.update({ trashed: true }, id)
  props.deleteProperty('FILE')
}
