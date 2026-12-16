import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import path from 'node:path'
import { z } from 'zod'
const mode = process.argv[2],
  sha = (data) => createHash('sha256').update(data).digest('hex')
const archive = '.cache/treehousecreations-oewn-data-2025.0.0.tgz',
  root = 'public/dictionary/',
  raw = '.cache/package/',
  hash = 'b4892698ac3ae89ccd602723909bb85d193b07581214cc9c4b2ac0da4bf4a289'
fs.mkdirSync('.cache', { recursive: true })
fs.mkdirSync(root, { recursive: true })
function check(value, message) {
  if (!value) throw Error(message)
}
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))
if (mode === 'fetch') {
  if (!fs.existsSync(archive)) {
    const res = await fetch(
      'https://registry.npmjs.org/@treehousecreations/oewn-data/-/oewn-data-2025.0.0.tgz',
    )
    check(res.ok, 'Download failed')
    fs.writeFileSync(archive, Buffer.from(await res.arrayBuffer()))
  }
  check(sha(fs.readFileSync(archive)) === hash, 'Incorrect source hash')
  console.log('Verified', archive, hash)
}
if (mode === 'import') {
  const file = process.argv.includes('--file') ? process.argv[process.argv.indexOf('--file') + 1] : archive
  check(sha(fs.readFileSync(file)) === hash, 'Expected pinned 2025.0.0 archive')
  execFileSync('tar', ['-xf', path.resolve(file), '-C', '.cache'])
  for (const name of ['LICENSE.md', 'WNDB_License.txt', 'README.md']) fs.copyFileSync(raw + name, root + name)
  const idx = read(raw + 'data/index.json'),
    fd = fs.openSync(raw + 'data/lookup.pack', 'r'),
    out = fs.openSync('.cache/entries.ndjson', 'w')
  let count = 0
  const imported = new Set()
  for (const bucket of idx.buckets) {
    const b = Buffer.alloc(bucket.length)
    fs.readSync(fd, b, 0, b.length, bucket.offset)
    check(sha(b) === bucket.sha256, 'Invalid source bucket')
    const data = JSON.parse(gunzipSync(b))
    for (const items of Object.values(data)) {
      const grouped = Object.groupBy(
        items.filter((x) => {
          if (imported.has(x.senseId)) return false
          imported.add(x.senseId)
          return true
        }),
        (s) => s.lemma + '|' + (s.pos === 's' ? 'a' : s.pos),
      )
      for (const [key, records] of Object.entries(grouped)) {
        const { lemma } = records[0],
          pos = key.split('|').at(-1)
        const senses = records.map((s) => ({
          id: s.senseId,
          synset: s.id,
          definition: s.definitions.join(' • '),
          examples: s.examples,
          synonyms: s.synonyms,
          antonyms: s.antonyms,
          broader: s.related.hypernym?.items.flatMap((x) => x.words) || [],
          narrower: s.related.hyponym?.items.flatMap((x) => x.words) || [],
        }))
        fs.writeSync(
          out,
          JSON.stringify({
            id: encodeURIComponent(key),
            lemma,
            pos,
            key: lemma.normalize('NFKC').toLowerCase(),
            senses,
          }) + '\n',
        )
        count += senses.length
      }
    }
  }
  fs.closeSync(fd)
  fs.closeSync(out)
  check(idx.senses === count, 'Incomplete import')
  console.log('Verified 256 source buckets, senses', count)
}
const core =
  'analyze analysis interpret evaluate infer compare contrast evidence academic ambiguous assess specific empirical research study language hypothesis method explain conclusion support argue clarify concise precise ambiguous credible reliable valid examine structure theory observe outcome process change estimate cause effect accurate develop approach decline increase require benefit identify relevant policy create indicate data source context issue consider alternative critical common establish evidence tendency imply assumption bias adequate consistent adapt environment culture education impact result demonstrate diverse concept principle strategy significant complex solution perspective assess respond contrast objective propose limitation illustrate challenge predict focus discover investigate material maintain improve behavior quality skeptical coherent view understand identify describe explain compare problem system practice argument reason decision community university information knowledge advocate genuine tentative strengthen undermine subtle elusive meticulous ambiguous pragmatic impartial rigorous candid'.split(
    ' ',
  )
const blocked =
  /sexual|vulgar|offensive|obscene|genital|slur|derogatory|archaic|obsolete|informal term|insult|racial|porn|prostitut|ethnic|slang|pejorative|anatomy|species of|tropical|genus|disease|mammal|religious|unlawful|kill|drug|poison|extinct|weapon|excrement|abusive|urine|violent|stupid|curse|fuck|shit|abortion|death|naked|idiot|racist|disparaging|euphemism|criminal|profan|offensiv|contemptuous/i
function rank(w) {
  const sense = w.senses[0],
    word = w.lemma
  if (
    !/^[a-z]{4,14}$/.test(word) ||
    blocked.test(JSON.stringify(w)) ||
    !sense.definition ||
    (!sense.examples.length && !sense.synonyms.length)
  )
    return -1
  const text = sense.definition
  return (
    200 * Number(core.includes(word)) +
    15 * Number(/tion$|ment$|ity$|ive$|ous$|ate$|ize$|ence$|able$|ance$|ism$/.test(word)) +
    14 *
      Number(
        /theory|ideas?|study|knowledge|change|thought|reason|understand|opinion|explain|information|learn|process|quality|evidence|relating to|language|ability|organization|judgment|meaning|condition|action|effect|attitude|discuss|communication|argument|mental|society|social|result|degree|system|science|method|express|develop/.test(
          text,
        ),
      ) +
    Math.min(10, sense.examples.length * 4) +
    Math.min(4, sense.synonyms.length) +
    Math.min(5, w.senses.length) +
    Number(w.pos === 'v' || w.pos === 'a') * 5 -
    Math.abs(8 - word.length)
  )
}
if (mode === 'build') {
  const index = new Map()
  for (const row of fs.readFileSync('.cache/entries.ndjson', 'utf8').trim().split('\n')) {
    const w = JSON.parse(row)
    if (index.has(w.id)) index.get(w.id).senses.push(...w.senses)
    else index.set(w.id, w)
  }
  const all = [...index.values()]
  const candidates = all
    .map((w) => [w, rank(w)])
    .filter((x) => x[1] > 0)
    .sort((a, b) => b[1] - a[1] || a[0].key.localeCompare(b[0].key, 'en'))
  const chosen = new Set(),
    curr = []
  for (const [w] of candidates)
    if (!chosen.has(w.key) && curr.length < 10000) {
      chosen.add(w.key)
      curr.push(w)
      w.rank = curr.length
    }
  const gre = new Set(
    [...curr].sort((a, b) => a.rank - b.rank + (b.key.length - a.key.length) * 480).slice(0, 5000),
  )
  const toefl = new Set(
    [...curr].sort((a, b) => a.rank - b.rank + (a.key.length - b.key.length) * 470).slice(0, 3000),
  )
  for (const w of all) {
    w.gre = gre.has(w)
    w.toefl = toefl.has(w)
    w.rank ??= 999999
    w.tier = w.rank <= 1000 ? 1 : w.rank <= 3000 ? 2 : w.rank <= 10000 ? 3 : 4
  }
  const shards = []
  all.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  for (let i = 0; i < all.length; i += 1500) {
    const part = all.slice(i, i + 1500),
      bytes = JSON.stringify(part),
      file = 'words-' + i / 1500 + '.json'
    fs.writeFileSync(root + file, bytes)
    shards.push({
      file,
      first: part[0].key,
      last: part.at(-1).key,
      size: Buffer.byteLength(bytes),
      sha: sha(bytes),
    })
  }
  const report = {
    version: 'OEWN 2025 · TreeHouse 2025.0.0',
    license: 'CC BY 4.0 + Princeton notice',
    sha256: hash,
    entries: all.length,
    lemmas: new Set(all.map((w) => w.lemma)).size,
    normalized: new Set(all.map((w) => w.key)).size,
    multiword: new Set(all.filter((w) => /\s/.test(w.lemma)).map((w) => w.lemma)).size,
    senses: all.reduce((t, w) => t + w.senses.length, 0),
    curriculum: curr.length,
    gre: gre.size,
    toefl: toefl.size,
    overlap: curr.filter((w) => w.gre && w.toefl).length,
    bytes: shards.reduce((t, x) => t + x.size, 0),
  }
  fs.writeFileSync(root + 'manifest.json', JSON.stringify({ ...report, shards }))
  fs.writeFileSync(root + 'core.json', JSON.stringify(curr.slice(0, 150)))
  console.log(report)
}
if (['validate', 'report'].includes(mode)) {
  const { shards, ...meta } = read(root + 'manifest.json')
  if (mode === 'validate') {
    const ids = new Set(),
      senses = new Set(),
      curr = new Set(),
      synsets = new Set(),
      lemmas = new Set()
    const str = z.string(),
      list = str.array(),
      schema = z.object({
        id: str,
        key: str,
        lemma: str,
        pos: str,
        tier: z.number(),
        gre: z.boolean(),
        toefl: z.boolean(),
        senses: z
          .array(
            z.object({
              id: str,
              synset: str,
              definition: z.string().min(1),
              examples: list,
              synonyms: list,
              antonyms: list,
              broader: list,
              narrower: list,
            }),
          )
          .min(1),
      })
    for (const shard of shards) {
      const b = fs.readFileSync(root + shard.file)
      check(sha(b) === shard.sha, 'Integrity error ' + shard.file)
      for (const w of JSON.parse(b)) {
        schema.parse(w)
        ids.add(w.id)
        lemmas.add(w.lemma)
        if (w.tier < 4) curr.add(w.key)
        for (const s of w.senses) {
          senses.add(s.id)
          synsets.add(s.synset)
        }
      }
    }
    check(
      ids.size === meta.entries &&
        lemmas.size === meta.lemmas &&
        senses.size === meta.senses &&
        curr.size === meta.curriculum &&
        synsets.size === 107519,
      'Graph counts ' + [ids.size, senses.size, synsets.size],
    )
    for (const file of ['LICENSE.md', 'WNDB_License.txt'])
      check(fs.statSync(root + file).size > 1000, 'License missing')
  }
  console.log(meta)
}
