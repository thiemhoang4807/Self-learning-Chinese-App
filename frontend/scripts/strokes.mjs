// Keep the full Make Me a Hanzi catalog local, but fetch only a small bucket at a time.
import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs'
const source = 'node_modules/hanzi-writer-data/'
const target = 'public/strokes-v2/'
mkdirSync(target, { recursive: true })
const buckets = Array.from({ length: 256 }, () => ({}))
let count = 0
for (const file of readdirSync(source)) {
  if (!/^\p{Script=Han}\.json$/u.test(file)) continue
  const char = file.slice(0, -5)
  const data = JSON.parse(readFileSync(source + file, 'utf8'))
  if (data.strokes?.length !== data.medians?.length || !data.strokes.length) throw Error(file)
  buckets[char.codePointAt(0) % 256][char] = data
  count++
}
buckets.forEach((data, index) => writeFileSync(target + index + '.json', JSON.stringify(data)))
copyFileSync(source + 'ARPHICPL.TXT', target + 'ARPHICPL.TXT')
copyFileSync('node_modules/hanzi-writer/LICENSE', target + 'HANZI-WRITER-LICENSE.txt')
console.log(count + ' characters in ' + buckets.length + ' stroke files')
