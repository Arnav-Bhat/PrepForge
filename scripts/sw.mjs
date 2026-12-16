import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
for (const size of [192, 512]) {
  const png = new PNG({ width: size, height: size })
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) / size) * 40,
      y = (Math.floor(i / size) / size) * 40
    const mark =
      (x >= 9 && x <= 15 && y > 11 && y < 28) ||
      (y > 11 && y <= 17 && x > 9 && x < 31 - (y - 11) * 0.66) ||
      (x > 18 && x < 26 - (y - 20) * 0.66 && y > 20 && y < 26)
    png.data.set(mark ? [255, 255, 255, 255] : [96, 70, 222, 255], 4 * i)
  }
  fs.writeFileSync('dist/icon-' + size + '.png', PNG.sync.write(png))
}
const files = fs
  .readdirSync('dist', { recursive: true })
  .map((f) => String(f).replaceAll('\\', '/'))
  .filter((f) => fs.statSync('dist/' + f).isFile() && !f.includes('dictionary/words-') && f !== 'sw.js')
const hash = createHash('sha256')
for (const f of files) hash.update(fs.readFileSync('dist/' + f))
fs.writeFileSync(
  'dist/sw.js',
  `const version='prepforge-${hash.digest('hex').slice(0, 15)}',files=${JSON.stringify(files.map((f) => '/' + f))}
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(files))))
self.addEventListener('message',e=>{if(e.data==='activate')self.skipWaiting()})
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('prepforge-')&&k!==version).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url)
if(e.request.method==='GET'&&u.origin===location.origin)e.respondWith(caches.open(version).then(async c=>(await c.match(e.request.mode==='navigate'&&!files.includes(u.pathname)?'/index.html':u.pathname))||fetch(e.request)))})`,
)
console.log(files.length, 'offline files')
