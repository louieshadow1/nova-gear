// Use NOVA's own folder, control and model readers. Only repository code runs here.
// User inputs are data files. This command never launches an adapter or opens a device.
import { randomUUID } from 'node:crypto'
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
const context = createContext({ NOVA: nova, Blob, TextDecoder, atob, crypto: { randomUUID } })
for (const filename of ['lib/three.min.js', 'src/packs.js', 'src/folders.js', 'src/pack-input.js', 'src/pack-model.js']) {
  runInContext(await readFile(join(root, 'NOVA', filename), 'utf8'), context, { filename })
}
const { DevicePacks: P, DeviceFolders, PackInput, PackModel } =
  runInContext('({ DevicePacks, DeviceFolders, PackInput, PackModel })', context)

async function input(path, jsonLimit = P.limits.driver) {
  const info = await lstat(path)
  const name = basename(path)
  P.check(info.isFile(), name + ' 需要是普通文件')
  const limit = /\.glb$/i.test(name) ? P.limits.model :
    /\.json$/i.test(name) ? jsonLimit : P.limits.cover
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
  P.check(info.isDirectory() || (info.isFile() && /\.(json|glb|webp|jpe?g|png)$/i.test(path)),
    '请选择设备目录、设备包、备份、驱动 JSON、GLB 或图片')
  let rows
  if (info.isFile()) {
    const file = await input(path, P.limits.json)
    rows = (await PackInput.readFiles([file])).rows
  } else {
    const pair = await readKit(path)
    const meta = pair.skin?.meta ?? {}
    if (bundled) P.check(meta.deviceId, '仓库设备包需要固定的 deviceId')
    const files = [...(pair.skin?.files ?? [])]
    if (pair.driver) files.push(pair.driver)
    rows = (await PackInput.readFiles(files, null, meta)).rows
  }
  let parts = 0, controls = 0
  for (const row of rows) {
    const { names } = await PackModel.inspect(row, { structureOnly: true })
    parts += names.length
    controls += row.driver?.capabilities.length ?? 0
  }
  return { ids: rows.map(row => row.deviceId), parts, controls }
}

const args = process.argv.slice(2)
const together = args[0] === '--together'
if (together) {
  args.shift()
  try {
    P.check(args.length >= 2 && args.length <= 3, '请同时指定一份设备卡和一张照片或一个 GLB，最多三份文件')
    const files = []
    for (const arg of args) files.push(await input(resolve(arg), P.limits.json))
    const { rows } = await PackInput.readFiles(files)
    P.check(rows.length === 1, '组合检查只适用于一件设备')
    const { names } = await PackModel.inspect(rows[0], { structureOnly: true })
    console.log('✓', rows[0].name, '·', names.length, '个部件 ·', rows[0].driver?.capabilities.length ?? 0, '个控件')
  } catch (error) {
    console.error('✗', error.message)
    process.exitCode = 1
  }
} else {
  const kits = join(root, '设备包')
  const paths = args.length ? args.map(p => resolve(p)) :
    (await readdir(kits, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => join(kits, e.name))
  const ids = new Set()
  let count = 0, parts = 0
  for (const path of paths) {
    try {
      const result = await check(path, !args.length)
      for (const id of result.ids) P.check(!ids.has(id), '重复的 deviceId ' + id)
      for (const id of result.ids) ids.add(id)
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
}
