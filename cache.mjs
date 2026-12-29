import { readdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const paths = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map((x) => x.parentPath.slice(4) + '/' + x.name)
  .sort()
const hash = createHash('sha256')
for (const path of paths) hash.update(path).update(readFileSync('dist' + path))
const script = readFileSync('sw.js', 'utf8')
writeFileSync(
  'dist/sw.js',
  'const version="' +
    hash.update(script).digest('hex') +
    '", paths=' +
    JSON.stringify(paths.map((x) => '.' + x)) +
    ';\n' +
    script
)
