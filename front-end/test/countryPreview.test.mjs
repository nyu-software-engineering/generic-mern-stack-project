import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCountryPreview } from '../src/map-editor/countryPreview.js'

const data = JSON.parse(readFileSync(new URL('../src/map-editor/countries-110m.json', import.meta.url), 'utf8'))

test('AI country codes map to the correct available country boundaries', () => {
  const answer = { description: 'These countries drive on the left.', selectedCountries: ['GBR', 'JPN', 'GBR', 'MLT', 'XYZ'] }
  const preview = buildCountryPreview(answer, data.features)
  assert.deepEqual(preview.selectedCountries, ['GBR', 'JPN'])
  assert.deepEqual(preview.countryNames, ['United Kingdom', 'Japan'])
  assert.equal(preview.description, answer.description)
  assert.deepEqual(answer.selectedCountries, ['GBR', 'JPN', 'GBR', 'MLT', 'XYZ'])
})

test('a result with no drawable countries has an empty preview', () => {
  assert.deepEqual(buildCountryPreview({ description: 'No mapped countries.', selectedCountries: ['XYZ'] }, data.features), {
    description: 'No mapped countries.', selectedCountries: [], countryNames: [],
  })
})

test('malformed responses are rejected instead of changing the map', () => {
  for (const answer of [null, {}, { description: 'Invalid', selectedCountries: 'GBR' }, { selectedCountries: [] }]) {
    assert.throws(() => buildCountryPreview(answer, data.features), /invalid map result/)
  }
})
