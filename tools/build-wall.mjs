// Assemble only the seven bundled examples. No browser profile or saved user wall is read.
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { Blob } from 'node:buffer'
import assert from 'node:assert/strict'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const readJSON = async file => JSON.parse(await readFile(file, 'utf8'))
const nova = {}
for (const key of ['devices', 'templates', 'showcases']) {
  nova[key] = await readJSON(join(root, 'NOVA', key + '.json'))
}
// Reuse the application's schema and default controls without loading its UI or IndexedDB.
const source = await readFile(join(root, 'NOVA', 'src', 'packs.js'), 'utf8')
const packs = runInNewContext(source + '\nDevicePacks', { NOVA: nova, Blob }, { filename: 'packs.js' })
const models = [
  ['雷蛇 巴塞利斯蛇 X 极速版', 'wall-basilisk-x', 16],
  ['贱驴 A3 瑰奇', 'wall-a3-rosy', 8],
  ['客制化鹦鹉螺 980', 'wall-nautilus-980', 7],
  ['黑爵 AJ159 APEX', 'wall-aj159-apex', 7],
  ['多彩 M800PRO', 'wall-m800-pro', 18],
  ['迈从 A7 V2 Pro', 'mchose-a7-v2-pro', 11],
  ['迈从 K99 V2 晴空蓝', 'mchose-k99-v2-sky', 13]
]
const rows = []
let parts = 0
for (const [name, id, expected] of models) {
  const folder = join(root, '设备包', name)
  const assets = join(folder, '外观')
  const descriptor = await readJSON(join(assets, '设备.json'))
  assert.equal(descriptor.deviceId, id)
  assert.equal(descriptor.name, name)
  const driver = await readJSON(join(folder, '驱动', name + '.driver.json'))
  const modelName = name + '.glb'
  const model = await readFile(join(assets, modelName))
  assert.equal(model.toString('ascii', 0, 4), 'glTF')
  assert.equal(model.readUInt32LE(4), 2)
  assert.equal(model.readUInt32LE(8), model.length)
  const gltf = JSON.parse(model.toString('utf8', 20, 20 + model.readUInt32LE(12)))
  const count = gltf.nodes.filter(node => node.mesh !== undefined).length
  assert.equal(count, expected, name)
  parts += count
  const covers = (await readdir(assets)).filter(f => /^封面\.(png|webp)$/.test(f))
  assert.equal(covers.length, 1)
  const cover = await readFile(join(assets, covers[0]))
  rows.push(packs.validate({
    ...descriptor, driver,
    model: { name: modelName, blob: new Blob([model]) },
    cover: { name: covers[0], blob: new Blob([cover]) }
  }))
}
packs.collection(rows)
const order = rows.map(row => row.deviceId)
const devices = []
for (const row of rows) {
  const portable = { ...row }
  for (const k of ['model', 'cover']) {
    const data = Buffer.from(await row[k].blob.arrayBuffer())
    portable[k] = { name: row[k].name, base64: data.toString('base64') }
  }
  devices.push(portable)
}
const backup = JSON.stringify({ format: 'nova-wall', schemaVersion: 1, order, devices }, null, 2)
assert.ok(Buffer.byteLength(backup) <= packs.limits.json)
await mkdir(join(root, 'dist'), { recursive: true })
const target = 'NOVA-七款外设整墙.json'
await writeFile(join(root, 'dist', target), backup, { flag: 'wx' })
console.log(`dist/${target} · ${devices.length} 件外设 · ${parts} 个部件`)
