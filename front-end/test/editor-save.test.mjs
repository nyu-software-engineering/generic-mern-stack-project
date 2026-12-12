import test from 'node:test'
import assert from 'node:assert/strict'
import { createSaveQueue } from '../src/map-editor/saveQueue.js'

test('writes are sent in order', async () => {
  const calls = []
  const queue = createSaveQueue(async (id, changes) => { calls.push([id, changes]) })
  await Promise.all([queue.save('1', { title: 'First' }), queue.save('1', { title: 'Second' })])
  assert.deepEqual(calls, [['1', { title: 'First' }], ['1', { title: 'Second' }]])
  assert.equal(queue.pending('1'), undefined)
})

test('next edit retries failed changes and keeps latest values', async () => {
  const calls = []
  const queue = createSaveQueue(async (id, changes) => {
    calls.push([id, changes])
    if (calls.length === 1) throw new Error('offline')
  })
  await assert.rejects(queue.save('1', { title: 'Old', styleId: 'forest' }), /offline/)
  assert.deepEqual(queue.pending('1'), { title: 'Old', styleId: 'forest' })
  await queue.save('1', { title: 'New' })
  assert.deepEqual(calls[1], ['1', { title: 'New', styleId: 'forest' }])
  assert.equal(queue.pending('1'), undefined)
})

test('failed edits do not leak into other maps', async () => {
  const queue = createSaveQueue(async (id, changes) => {
    if (id === '1') throw new Error('offline')
    assert.deepEqual(changes, { title: 'Other' })
  })
  await assert.rejects(queue.save('1', { title: 'First' }))
  await queue.save('2', { title: 'Other' })
  await queue.wait()
  assert.deepEqual(queue.pending('1'), { title: 'First' })
  assert.equal(queue.pending('2'), undefined)
})
