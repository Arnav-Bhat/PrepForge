import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
const config = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'))
const root = 'src-tauri/icons/'
fs.mkdirSync(root, { recursive: true })
const source = PNG.sync.read(fs.readFileSync('dist/icon-512.png'))
const tiles = [16, 32, 48, 64, 128, 256].map((width) => {
  const dest = new PNG({ width, height: width })
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const i = 4 * (Math.floor((y * 512) / width) * 512 + Math.floor((x * 512) / width))
      dest.data.writeUInt32LE(source.data.readUInt32LE(i), 4 * (y * width + x))
    }
  return { width, png: PNG.sync.write(dest) }
})
const head = Buffer.alloc(6 + 16 * tiles.length)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(tiles.length, 4)
let offset = head.length
for (const [i, { width, png }] of tiles.entries()) {
  const pos = 6 + 16 * i
  head[pos] = head[pos + 1] = width % 256
  head.writeUInt16LE(1, pos + 4)
  head.writeUInt16LE(32, pos + 6)
  head.writeUInt32LE(png.length, pos + 8)
  head.writeUInt32LE(offset, pos + 12)
  offset += png.length
}
fs.writeFileSync(root + 'icon.ico', Buffer.concat([head, ...tiles.map((t) => t.png)]))
fs.copyFileSync('dist/icon-512.png', root + 'icon.png')
for (const f of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) fs.copyFileSync(f, 'dist/' + f)
const target = 'x86_64-pc-windows-msvc'
const cli = 'node_modules/@tauri-apps/cli/tauri.js'
if (process.argv.includes('--check')) {
  const r = spawnSync(process.execPath, [cli, '--version'], { stdio: 'inherit' })
  let ready = r.status === 0 && process.platform === 'win32' && process.arch === 'x64'
  for (const name of ['cargo', 'rustc']) {
    const v = spawnSync(name, ['--version'], { stdio: 'inherit', timeout: 10000 })
    if (v.status !== 0) {
      console.error('Unavailable tool: ' + name)
      ready = false
    }
  }
  const vs = process.env['ProgramFiles(x86)'] + '/Microsoft Visual Studio/Installer/vswhere.exe'
  const cpp = spawnSync(
    vs,
    [
      '-products',
      '*',
      '-requires',
      'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
      '-property',
      'installationPath',
    ],
    { encoding: 'utf8', timeout: 10000 },
  )
  if (!cpp.stdout?.trim()) {
    console.error('MSVC x64 C++ tools were not detected via vswhere.')
    ready = false
  }
  process.exit(ready ? 0 : 1)
}
if (process.platform !== 'win32') throw Error('Run the installer build on Windows x64.')
const started = Date.now()
const run = spawnSync(process.execPath, [cli, 'build', '--target', target, '--bundles', 'nsis'], {
  stdio: 'inherit',
})
if (run.status !== 0) process.exit(run.status ?? 1)
const dir = 'src-tauri/target/' + target + '/release/bundle/nsis/'
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.exe') && fs.statSync(dir + f).mtimeMs >= started - 1000)
if (files.length !== 1) throw Error('Expected exactly one fresh installer')
fs.mkdirSync('release', { recursive: true })
const name = 'PrepForge-Setup-x64.exe'
const bytes = fs.readFileSync(dir + files[0])
if (bytes.toString('ascii', 0, 2) !== 'MZ') throw Error('Invalid Windows artifact')
const sha = createHash('sha256').update(bytes).digest('hex')
fs.writeFileSync('release/' + name, bytes)
fs.writeFileSync('release/' + name + '.sha256', sha + '  ' + name + '\n')
console.log(config.version, name, bytes.length, sha)
