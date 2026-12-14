import test from 'node:test'
import assert from 'node:assert/strict'
import { clampOffset, clampZoom } from '../src/map-editor/mapView.js'

test('zoom stays within the supported range', () => {
  assert.equal(clampZoom(0), 1)
  assert.equal(clampZoom(3), 3)
  assert.equal(clampZoom(6), 5)
})

test('panning stays inside map edges', () => {
  assert.deepEqual(clampOffset({ x: 900, y: -900 }, 3, 840, 450), { x: 840, y: -450 })
})

test('zooming out clamps the existing offset immediately', () => {
  assert.deepEqual(clampOffset({ x: 300, y: -150 }, 1.5, 400, 200), { x: 100, y: -50 })
  assert.deepEqual(clampOffset({ x: 300, y: -150 }, 1, 400, 200), { x: 0, y: 0 })
})

test('allows panning inside bounds without modifying coordinates', () => {
  assert.deepEqual(clampOffset({ x: -10, y: 20 }, 2, 400, 200), { x: -10, y: 20 })
})
