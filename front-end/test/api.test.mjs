import { test } from 'node:test'
import assert from 'node:assert/strict'
import api from '../src/api.js'

test('API handles JSON, empty responses and proxy errors', async () => {
  const originalFetch = globalThis.fetch
  const originalWindow = globalThis.window
  globalThis.window = new EventTarget()
  let expired = 0
  window.addEventListener('session-expired', () => expired++)
  try {
    globalThis.fetch = async () => Response.json({ ok: true })
    assert.deepEqual(await api('/maps'), { ok: true })
    globalThis.fetch = async () => new Response(null, { status: 204 })
    assert.equal(await api('/maps/1'), null)
    globalThis.fetch = async () => Response.json({ error: 'Not found' }, { status: 404 })
    await assert.rejects(api('/maps/1'), { message: 'Not found', status: 404 })
    globalThis.fetch = async () => new Response('<html>bad gateway</html>', { status: 502 })
    await assert.rejects(api('/maps'), { message: 'Request failed.', status: 502 })
    globalThis.fetch = async () => new Response('', { status: 401 })
    await assert.rejects(api('/maps'), { status: 401 })
    assert.equal(expired, 1)
    await assert.rejects(api('/auth/login'), { status: 401 })
    assert.equal(expired, 1)
    globalThis.fetch = async () => new Response('not JSON')
    await assert.rejects(api('/maps'), /Invalid response from server/)
  } finally {
    globalThis.fetch = originalFetch
    globalThis.window = originalWindow
  }
})
