import test from 'node:test'
import assert from 'node:assert/strict'
import { drawMap } from '../src/map-editor/exportMap.js'
import { DEFAULT_MAP, getMapFor, STYLES } from '../src/map-editor/editorData.js'

function canvas() {
  const calls = []
  const ctx = {
    fillRect: (...args) => calls.push(['rect', ...args]),
    fillText: (...args) => calls.push(['text', ...args]),
    drawImage: (...args) => calls.push(['image', ctx.filter, ...args]),
  }
  return { ctx, calls }
}

const image = { naturalWidth: 840, naturalHeight: 450 }

test('exports title, subtitle and both legend labels without distorting the map', () => {
  const { ctx, calls } = canvas()
  drawMap(ctx, image, DEFAULT_MAP, STYLES[0])
  const text = calls.filter(([type]) => type === 'text').map((call) => call[1])
  assert.deepEqual(text, [DEFAULT_MAP.title, DEFAULT_MAP.subtitle, ...DEFAULT_MAP.legendLabels])
  const [, , , x, y, width, height] = calls.find(([type]) => type === 'image')
  assert.ok(x >= 40 && y >= 120 && y + height <= 800)
  assert.ok(Math.abs(width / height - 840 / 450) < 0.0001)
})

test('omits a blank subtitle and leaves more space for the map', () => {
  const { ctx, calls } = canvas()
  drawMap(ctx, image, { ...DEFAULT_MAP, subtitle: '' }, STYLES[0])
  assert.equal(calls.filter(([type]) => type === 'text').length, 3)
  assert.equal(calls.find(([type]) => type === 'image')[5], 1320)
})

test('exports historical image style and source attribution', () => {
  const { ctx, calls } = canvas()
  const asset = { provider: 'Collection', license: 'CC0', author: 'Author', pageUrl: 'https://example.com' }
  drawMap(ctx, { naturalWidth: 100, naturalHeight: 300 }, { ...DEFAULT_MAP, asset, imageStyle: 'warm' }, STYLES[0])
  const [, filter, , x, y, width, height] = calls.find(([type]) => type === 'image')
  assert.equal(filter, 'sepia(0.5)')
  assert.equal(width / height, 1 / 3)
  assert.ok(x >= 40 && y >= 120 && y + height <= 800)
  assert.equal(ctx.filter, 'none')
  assert.ok(calls.some((call) => call[1] === 'Collection · CC0 · Author'))
  assert.ok(calls.some((call) => call[1] === asset.pageUrl))
})

test('saved maps do not inherit the demo subtitle', () => {
  assert.equal(getMapFor({ id: '7', name: 'My Map' }).subtitle, '')
  assert.equal(getMapFor({ id: '7', subtitle: 'My subtitle' }).subtitle, 'My subtitle')
  assert.equal(getMapFor({ id: 'demo-world' }).subtitle, DEFAULT_MAP.subtitle)
})
