import * as pdf from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
pdf.GlobalWorkerOptions.workerSrc = worker
export async function extract(file: File, progress: (msg: string) => void, signal: AbortSignal) {
  const task = pdf.getDocument({ data: await file.arrayBuffer(), useWasm: false, verbosity: 0 })
  task.onPassword = (update: (p: string | Error) => void, reason: number) => {
    const password = window.prompt(
      reason === 1 ? 'PDF password (local only)' : 'Incorrect password. Retry or cancel.'
    )
    update(password || new Error('Cancelled'))
  }
  signal.addEventListener('abort', () => void task.destroy(), { once: true })
  try {
    const doc = await task.promise
    let text = ''
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted()
      progress('Page ' + i + ' of ' + doc.numPages)
      const content = await (await doc.getPage(i)).getTextContent()
      for (const item of content.items) if ('str' in item) text += item.str + (item.hasEOL ? '\n' : ' ')
      text += '\n'
    }
    if (!text.trim()) throw Error()
    return text
  } finally {
    await task.destroy()
  }
}
