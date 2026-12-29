// Run with Node.js 20+ using only built-ins. No files are written.
import { strict as assert } from 'node:assert'
import { File } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createContext, runInContext } from 'node:vm'
import { test } from 'node:test'

const path = s => fileURLToPath(new URL('../' + s, import.meta.url))
const read = s => readFile(path(s))
const json = async s => JSON.parse(await read(s))
const asFile = async filename => new File([await read('examples/' + filename)], filename)
const file = (obj, name = 'card.nova.json') => new File([JSON.stringify(obj)], name)
const nova = {}
for (const k of ['devices', 'templates', 'showcases']) nova[k] = await json('NOVA/' + k + '.json')
const context = createContext({ NOVA: nova, Blob, TextDecoder, atob, setTimeout: fn => queueMicrotask(fn), crypto: { randomUUID } })
for (const name of ['lib/three.min.js', 'src/packs.js', 'src/pack-input.js',
  'src/card-art.js', 'src/adapter-link.js', 'src/folders.js', 'src/pack-model.js']) {
  runInContext((await read('NOVA/' + name)).toString(), context, { filename: name })
}
const { DevicePacks: P, PackModel, PackInput: I, DeviceFolders, cardArt } =
  runInContext('({ DevicePacks, PackModel, PackInput, DeviceFolders, cardArt })', context)
const card = { deviceId: 'desk-1', name: 'Desk One', category: 'gamepad' }
const photo = await asFile('Orbit.webp')
const model = await asFile('Orbit.glb')
const inspect = row => PackModel.inspect(row, { structureOnly: true })

test('three fields make a card without inventing a driver or a mesh', () => {
  const row = P.validate(card)
  assert.equal(row.schemaVersion, 1)
  assert.equal(row.cover, null)
  assert.equal(row.model, null)
  assert.equal(row.driver, null)
  assert.equal(P.catalog([row]).at(-1).state, 'card')
})

test('schema, sample backup and illustrated category templates agree', async () => {
  const schema = await json('docs/device.schema.json')
  const { rows, order } = P.decode(await json('examples/desk.wall.json'))
  const keys = Object.keys(P.templates).sort()
  assert.deepEqual(schema.$defs.category.enum.sort(), keys)
  assert.deepEqual(Array.from(rows, r => r.category).sort(), keys)
  assert.deepEqual(Array.from(order), Array.from(rows, r => r.deviceId))
  assert.equal(new Set(keys.map(cardArt)).size, keys.length)
  for (const k of keys) {
    assert.match(cardArt(k), /^data:image\/svg\+xml/)
    assert.ok(P.validate({ ...card, category: k, driver: true }).driver.capabilities.length)
  }
})

test('single images and photo batches use the filename and a unique id', async () => {
  const files = ['keyboard', 'USB Hub', '手柄', 'webcam', '绘图板'].map(name => new File([photo], name + '.webp'))
  const { rows } = await I.readFiles(files)
  assert.deepEqual(Array.from(rows, row => row.category), ['keyboard', 'hub', 'gamepad', 'webcam', 'tablet'])
  assert.ok(P.catalog(rows).slice(-5).every(row => row.state === 'photo'))
  assert.equal(new Set(rows.map(r => r.deviceId)).size, rows.length)
  for (const row of rows) {
    assert.equal((await inspect(row)).names.length, 0)
    assert.equal(row.driver, null)
    assert.equal(row.model, null)
  }
})

test('handwritten card + loose assets, folder and portable model agree', async () => {
  const [{ rows: [combined] }, { rows: [portable] }] = await Promise.all([
    I.readFiles([photo, file(card), model]), I.readFiles([await asFile('Orbit.nova.json')])
  ])
  assert.equal(combined.deviceId, card.deviceId)
  assert.equal(combined.cover.blob.size, photo.size)
  assert.equal(combined.model.blob.size, model.size)
  assert.equal((await inspect(combined)).names.length, 6)
  assert.equal((await inspect(portable)).names.length, 6)
  const simple = new File([photo], 'cover.webp')
  simple.webkitRelativePath = 'kit/appearance/cover.webp'
  const pair = await DeviceFolders.fromPicker([simple])
  const { rows } = await I.readFiles(pair.skin.files, null, pair.skin.meta)
  assert.equal(rows[0].cover.blob.size, photo.size)
  assert.equal(rows[0].driver, null)
  await assert.rejects(I.readFiles([await asFile('Orbit.nova.json'), model]), /已有模型/)
  await assert.rejects(I.readFiles([file(card), photo, photo]), /一张照片/)
})

test('loose driver, picture and GLB combine into one portable device', async () => {
  const { rows } = await I.readFiles([await asFile('Orbit.driver.json'), photo, model])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].driver.capabilities.length, 4)
  assert.equal(P.catalog(rows).at(-1).state, 'both')
  assert.equal((await inspect(rows[0])).names.length, 6)
})

test('reject damaged files, external URLs, paths and unsupported fields', async () => {
  await assert.rejects(P.parseFile(new File([new Uint8Array([255,254])], 'bad.json')), /UTF-8/)
  await assert.rejects(P.parseFile(new File(['{"bad":}'], 'bad.json')), /解析/)
  await assert.rejects(I.readFiles([new File(['bad'], 'setup.exe')]), /PNG/)
  for (const change of [
    { schemaVersion: 2 }, { category: 'invalid' }, { category: 'constructor' }, { deviceId: 'A' },
    { deviceId: 'constructor' }, { deviceId: 'prototype' }, { deviceId: 'basilisk-x' }, { deviceId: 'x'.repeat(49) },
    { name: '  ' }, { name: 'z'.repeat(57) }, { description: 'z'.repeat(361) },
    { cover: { name: '../img.png', base64: 'aGk=' } }, { cover: { name: 'ok.png', base64: 'a===a===' } },
    { model: { name: 'x.glb', url: 'https://example.invalid/' } },
    { driver: { type: 'script' } }, { driver: { capabilities: ['unsupported'] } },
    { driver: true, profile: { setRgb: 'white' } }, { profile: { mute: true } }, { unknown: true }
  ]) assert.throws(() => P.validate({ ...card, ...change }))
  for (const name of ['bad.jpg', 'bad.png', 'bad.webp', 'bad.glb']) {
    const { rows } = await I.readFiles([new File(['bad'], name)])
    await assert.rejects(inspect(rows[0]))
  }
})

test('batch validation is atomic and checks order, quantity and total size', async () => {
  const wall = { format: 'nova-wall', schemaVersion: 1, devices: [card], order: ['basilisk-x', card.deviceId] }
  const { order } = P.decode(wall)
  assert.deepEqual(Array.from(order), wall.order)
  await assert.rejects(I.readFiles([file(card), file(card)]), /重复/)
  await assert.rejects(I.readFiles([file(wall), photo]), /单独/)
  await assert.rejects(I.readFiles([file(card), await asFile('Orbit.driver.json')]), /独立驱动/)
  assert.throws(() => P.decode({ ...wall, devices: [card, { ...card, category: 'unknown' }] }), /devices\[1\]/)
  assert.throws(() => P.decode({ ...wall, order: ['missing'] }))
  assert.throws(() => P.decode({ ...wall, order: [card.deviceId, card.deviceId] }))
  const cards = Array.from({ length: 80 }, (_, i) => ({ ...card, deviceId: 'd' + i }))
  assert.equal(P.decode({ ...wall, devices: cards, order: [] }).rows.length, 80)
  assert.throws(() => P.decode({ ...wall, devices: cards.concat(card) }))
  assert.throws(() => P.collection([{ ...card, model: { blob: { size: P.limits.total + 1 } } }]))
  for (const type of ['model', 'cover']) {
    const reader = { size: P.limits[type] + 1, arrayBuffer: () => assert.fail('should check before reading') }
    assert.throws(() => I.checkedBytes(reader, type), /超过/)
  }
})

test('memory mode reports its status and a rejected commit preserves earlier rows', async () => {
  const store = await P.DeviceStore()
  assert.equal(store.backend, '内存')
  await store.commit([card], [card.deviceId])
  const old = store.data
  await assert.rejects(store.commit([card, card], [card.deviceId]))
  await assert.rejects(store.commit([card], ['missing']))
  assert.equal(store.data, old)
  assert.equal(store.data.rev, 1)
})

test('folder-v1 checks the adapter again before writing, and validates each reply', async () => {
  const link = runInContext('adapterLink', context)
  const kit = P.validate(await json('examples/适配器示例/Studio.nova.json'))
  const descriptor = await json('examples/适配器示例/nova-adapter.json')
  const writes = []
  let manifest = descriptor, response = {}
  const folder = {
    async getFileHandle(name, options) {
      if (name === 'nova-adapter.json') return { getFile: () => file(manifest, name) }
      if (options?.create) {
        assert.match(name, /^nova-request-[a-f0-9-]{36}\.json$/)
        return { createWritable: () => ({
          write: text => writes.push(JSON.parse(text)),
          close: () => {}
        }) }
      }
      const { requestId, deviceId } = writes.at(-1)
      assert.equal(name, 'nova-reply-' + requestId + '.json')
      if (response === null) throw Object.assign(Error('Missing'), { name: 'NotFoundError' })
      return { getFile: () => file({ schemaVersion: 1, deviceId, requestId, ok: true, ...response }, name) }
    }
  }
  const send = await link(kit, folder)
  const profile = { volume: 30, mute: false }
  manifest = { ...descriptor, version: '2.0' }
  await assert.rejects(send(profile), /不符/)
  manifest = descriptor
  await assert.rejects(send({ volume: 101 }), /超出范围/)
  assert.equal(writes.length, 0)
  const first = send(profile)
  await assert.rejects(send(profile), /正在等待/)
  assert.match(await first, /已回执/)
  assert.deepEqual(writes[0].values, profile)
  response = { requestId: 'other' }
  await assert.rejects(send(profile), /不匹配/)
  response = { ok: false }
  await assert.rejects(send(profile), /拒绝/)
  response = null
  await assert.rejects(send(profile), /不会自动重试/)
  assert.equal(writes.length, 4)
  assert.equal(new Set(writes.map(x => x.requestId)).size, 4)
})
