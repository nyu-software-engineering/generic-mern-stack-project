import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const countries = JSON.parse(readFileSync(new URL('../src/map-editor/countries-110m.json', import.meta.url), 'utf8'))

test('country IDs are unique and usable by the map editor', () => {
  assert.equal(countries.type, 'FeatureCollection')
  assert.ok(countries.features.length > 0)
  const ids = new Set()
  for (const country of countries.features) {
    assert.match(country.id, /^[A-Z]{3}$/)
    assert.ok(!ids.has(country.id), `Duplicate country: ${country.id}`)
    assert.ok(country.properties.name.trim())
    ids.add(country.id)
  }
  for (const id of ['USA', 'CAN', 'GBR', 'FRA', 'CHN', 'AUS', 'KOS']) {
    assert.ok(ids.has(id), `Missing country: ${id}`)
  }
})

test('country geometry contains drawable, closed polygon rings', () => {
  for (const { id, geometry } of countries.features) {
    assert.ok(['Polygon', 'MultiPolygon'].includes(geometry.type), id)
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    assert.ok(polygons.length > 0, id)
    for (const polygon of polygons) {
      assert.ok(polygon.length > 0, id)
      for (const ring of polygon) {
        assert.ok(ring.length >= 4, id)
        assert.deepEqual(ring[0], ring.at(-1), id)
        for (const [longitude, latitude] of ring) {
          assert.ok(Number.isFinite(longitude) && Math.abs(longitude) <= 180, id)
          assert.ok(Number.isFinite(latitude) && Math.abs(latitude) <= 90, id)
        }
      }
    }
  }
})
