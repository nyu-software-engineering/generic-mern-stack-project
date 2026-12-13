
import { expect } from 'chai'
import request from 'supertest'
import { createTestApp } from './helpers/http.js'

describe('[Maurice] GET /api/health', () => {
  it('returns status ok', async () => {
    const response = await request(createTestApp()).get('/api/health')

    expect(response.status).to.equal(200)
    expect(response.body).to.deep.equal({ status: 'ok' })
  })
})

describe('[Elize] GET /api/ready', () => {
  it('returns 503 when MongoDB is disconnected', async () => {
    const response = await request(createTestApp()).get('/api/ready')

    expect(response.status).to.equal(503)
    expect(response.body).to.deep.equal({ status: 'not ready' })
  })

  it('prevents caching of readiness responses', async () => {
    const response = await request(createTestApp()).get('/api/ready')

    expect(response.headers['cache-control']).to.equal('no-store')
  })

  it('keeps the health endpoint available without MongoDB', async () => {
    const response = await request(createTestApp()).get('/api/health')

    expect(response.status).to.equal(200)
    expect(response.body).to.deep.equal({ status: 'ok' })
  })
})