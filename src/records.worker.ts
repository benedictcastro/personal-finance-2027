import { migrate, validate } from './domain'
import { normalize, ingest } from './imports'
import { seal, unlock } from './vault'
// CPU-heavy work on copies. The UI owns the only IndexedDB transaction.
self.onmessage = async ({ data }) => {
  try {
    if (data.task === 'unlock') self.postMessage({ result: await unlock(data.pass, data.file) })
    else if (data.task === 'seal') {
      const value = migrate(data.db)
      self.postMessage({ result: await seal(data.session, value) })
    } else {
      const { rows, options, db } = data
      const sources = await normalize(rows, options, db)
      const added = ingest(db, sources, options.type)
      validate(db)
      self.postMessage({ result: { db, added, sources } })
    }
  } catch (e) {
    self.postMessage({
      error:
        e instanceof Error && e.name === 'Error'
          ? e.message
          : 'Invalid data or insufficient storage. Check the file and retry.',
    })
  }
}
