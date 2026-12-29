export function compute<T>(message: object, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./records.worker.ts', import.meta.url), { type: 'module' })
    const stop = () => {
      worker.terminate()
      signal?.removeEventListener('abort', abort)
    }
    const abort = () => {
      stop()
      reject(Error('Processing cancelled.'))
    }
    signal?.addEventListener('abort', abort)
    worker.onmessage = ({ data }) => {
      stop()
      if (data.error) reject(Error(data.error))
      else resolve(data.result)
    }
    worker.onerror = () => {
      stop()
      reject(Error('Local processing failed. Reload and try again.'))
    }
    try {
      worker.postMessage(message)
    } catch (error) {
      stop()
      reject(error)
    }
  })
}
