import Papa from 'papaparse'
import { readSheet } from 'read-excel-file/web-worker'
self.onmessage = async ({ data: { file, encoding } }) => {
  try {
    let rows: string[][]
    if (/\.xlsx$/i.test(file.name)) {
      const cells = await readSheet(await file.arrayBuffer(), 1)
      rows = cells.map((row) =>
        Array.from(row, (x) => (x instanceof Date ? x.toISOString().slice(0, 10) : String(x ?? '')))
      )
    } else {
      const csv = new TextDecoder(encoding, { fatal: true }).decode(await file.arrayBuffer())
      const result = Papa.parse<string[]>(csv, { skipEmptyLines: 'greedy' })
      if (result.errors.length) throw Error()
      rows = result.data
    }
    if (
      rows.length > 50001 ||
      rows.length < 2 ||
      rows.some((r) => r.length !== rows[0].length || r.length > 150)
    )
      throw Error()
    self.postMessage({ rows })
  } catch {
    self.postMessage({
      error: 'Unsupported table. Check encoding, headers and row lengths, or convert to CSV.',
    })
  }
}
