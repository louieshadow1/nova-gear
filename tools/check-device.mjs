// Use NOVA's own folder, control and model readers. Only repository code runs here.
// User inputs are data files. This command never launches an adapter or opens a device.
import { File } from 'node:buffer'
import { lstat, readdir, readFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createContext, runInContext } from 'node:vm'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const nova = {}
for (const key of ['devices', 'templates', 'showcases']) {
  nova[key] = JSON.parse(await readFile(join(root, 'NOVA', key + '.json'), 'utf8'))
}
const context = createContext({ NOVA: nova, Blob, TextDecoder, atob })
for (const filename of ['lib/three.min.js', 'src/packs.js', 'src/folders.js', 'src/pack-model.js']) {
  runInContext(await readFile(join(root, 'NOVA', filename), 'utf8'), context, { filename })
}
const { DevicePacks: P, DeviceFolders, PackModel } =
  runInContext('({ DevicePacks, DeviceFolders, PackModel })', context)

async function input(path) {
  const info = await lstat(path)
  const name = basename(path)
  P.check(info.isFile(), name + ' 需要是普通文件')
  const limit = /\.glb$/i.test(name) ? P.limits.model :
    /\.json$/i.test(name) ? P.limits.driver : P.limits.cover
  P.check(info.size > 0 && info.size <= limit, name + ' 为空或超过大小限制')
  return new File([await readFile(path)], name)
}

async function readKit(path) {
  const entries = await readdir(path, { withFileTypes: true })
  const files = []
  for (const entry of entries) {
    if (!/^(外观|驱动|appearance|driver)$/i.test(entry.name)) continue
    P.check(entry.isDirectory(), entry.name + ' 需要是普通目录')
    const dir = join(path, entry.name)
    const names = await readdir(dir)
    P.check(names.length <= 512, '目录内容过多')
    for (const name of names) {
      if (/^[.~]/.test(name)) continue
      P.check(/\.(glb|png|webp|jpe?g|json)$/i.test(name), '请移出无关文件 ' + name)
      // Defer reads until NOVA has selected a single model, cover and driver.
      files.push({ name, webkitRelativePath: 'kit/' + entry.name + '/' + name,
        getFile: () => input(join(dir, name)) })
    }
  }
  return DeviceFolders.fromPicker(files)
}

async function check(path, bundled) {
  const info = await lstat(path)
  P.check(info.isDirectory() || (info.isFile() && /\.driver\.json$/i.test(path)),
    '请选择一个设备目录或一份 .driver.json')
  const pair = info.isDirectory() ? await readKit(path) : { driver: await input(path) }
  const meta = pair.skin?.meta ?? {}
  const driver = pair.driver ? await P.parseFile(pair.driver, P.limits.driver) : undefined
  if (pair.driver) {
    P.check(driver && ['capabilities', 'type', 'controls', 'adapter', 'bridge']
      .some(k => Object.hasOwn(driver, k)), '请使用独立的驱动描述')
  }
  const category = meta.category ?? driver?.category
  P.check(category, '请在驱动或设备信息中明确填写 category')
  if (bundled) P.check(meta.deviceId, '仓库设备包需要固定的 deviceId')
  const files = pair.skin?.files ?? []
  const asset = regex => {
    const f = files.find(file => regex.test(file.name))
    if (f) return { name: f.name, blob: f }
  }
  const row = P.validate({
    name: basename(path).slice(0, 56), deviceId: 'local-preview', category, ...meta,
    model: asset(/\.glb$/i), cover: asset(/\.(png|webp|jpe?g)$/i), driver
  })
  const { names } = await PackModel.inspect(row, { structureOnly: true })
  return { id: meta.deviceId, parts: names.length, controls: row.driver?.capabilities.length ?? 0 }
}

const args = process.argv.slice(2)
const kits = join(root, '设备包')
const paths = args.length ? args.map(p => resolve(p)) :
  (await readdir(kits, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => join(kits, e.name))
const ids = new Set()
let count = 0, parts = 0
for (const path of paths) {
  try {
    const result = await check(path, !args.length)
    if (result.id) {
      P.check(!ids.has(result.id), '重复的 deviceId ' + result.id)
      ids.add(result.id)
    }
    count++
    parts += result.parts
    console.log('✓', basename(path), '·', result.parts, '个部件 ·', result.controls, '个控件')
  } catch (error) {
    console.error('✗', basename(path), '·', error.message)
    process.exitCode = 1
  }
}
if (!paths.length) {
  console.error('设备包目录为空')
  process.exitCode = 1
}
console.log('结构检查通过', count + '/' + paths.length, '·', parts, '个部件')
