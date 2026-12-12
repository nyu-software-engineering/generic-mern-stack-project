import { expect } from 'chai'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const server = fileURLToPath(new URL('../server.js', import.meta.url))

function startServer(env) {
  return spawnSync(process.execPath, [server], {
    env: {
      ...process.env,
      JWT_SECRET: 'test-secret-used-only-for-startup-tests',
      MONGODB_URI: '',
      ANTHROPIC_API_KEY: '',
      ...env
    },
    encoding: 'utf8',
    timeout: 10000
  })
}

describe('Backend startup', function () {
  this.timeout(12000)

  it('exits when the database address is missing', () => {
    const result = startServer({})
    expect(result.error).to.equal(undefined)
    expect(result.status).to.equal(1)
    expect(result.stderr).to.include('Set MONGODB_URI')
    expect(result.stdout).not.to.include('MapMaker API running')
  })

  it('exits when the database address is invalid', () => {
    const result = startServer({ MONGODB_URI: 'not-a-mongodb-uri' })
    expect(result.error).to.equal(undefined)
    expect(result.status).to.equal(1)
    expect(result.stderr).to.include('MongoDB connection failed')
    expect(result.stdout).not.to.include('MapMaker API running')
  })
})
