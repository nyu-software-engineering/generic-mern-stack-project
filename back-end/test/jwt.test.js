import { expect } from 'chai'
import { SignJWT, jwtVerify } from 'jose'
import { createApp } from '../app.js'
import { useFakeMaps } from './fakeMaps.js'

describe('JWT authentication', () => {
  const secret = 'a-test-secret-used-only-for-automated-tests'
  const key = new TextEncoder().encode(secret)
  let server, base, cookie, user, restoreMaps

  before(async () => {
    restoreMaps = useFakeMaps()
    server = createApp(secret).listen(0, '127.0.0.1')
    await new Promise(resolve => server.once('listening', resolve))
    base = `http://127.0.0.1:${server.address().port}`
  })

  after(async () => {
    restoreMaps()
    await new Promise(resolve => server.close(resolve))
  })

  function request(path, method = 'GET', body, session = '') {
    return fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: session },
      body: body && JSON.stringify(body),
    })
  }

  async function register(email, username) {
    return request('/api/register', 'POST', { email, username, password: 'test-password' })
  }

  it('requires a valid session for private routes', async () => {
    for (const path of ['/api/auth/me', '/api/maps', '/api/menu', '/api/examples', '/api/chat']) {
      expect((await request(path)).status).to.equal(401)
    }
    expect((await request('/api/maps', 'POST', { name: 'Unauthorized' })).status).to.equal(401)
    expect((await request('/api/maps', 'GET', undefined, 'mapmaker_token=invalid')).status).to.equal(401)
  })

  it('signs a one-hour JWT when registering or logging in', async () => {
    const response = await register('alice@example.com', 'Alice')
    expect(response.status).to.equal(201)
    user = await response.json()
    const header = response.headers.get('set-cookie')
    expect(header).to.include('HttpOnly')
    expect(header).to.include('SameSite=Strict')
    cookie = header.split(';')[0]
    const { payload } = await jwtVerify(cookie.split('=')[1], key, { algorithms: ['HS256'], issuer: 'mapmaker' })
    expect(payload.sub).to.equal(user.id)
    expect(payload.exp - payload.iat).to.equal(3600)
    expect(payload).not.to.have.property('passwordHash')
    const login = await request('/api/login', 'POST', { email: 'alice@example.com', password: 'test-password' })
    expect(login.status).to.equal(200)
    cookie = login.headers.get('set-cookie').split(';')[0]
    const me = await request('/api/auth/me', 'GET', undefined, cookie)
    expect(await me.json()).to.deep.equal({ id: user.id, username: 'Alice' })
  })

  it('rejects tampered and expired tokens', async () => {
    const tampered = cookie.slice(0, -4) + 'AAAA'
    expect((await request('/api/maps', 'GET', undefined, tampered)).status).to.equal(401)
    const expired = await new SignJWT({ version: 0 })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id).setIssuer('mapmaker').setIssuedAt()
      .setExpirationTime('1 second ago').sign(key)
    expect((await request('/api/maps', 'GET', undefined, 'mapmaker_token=' + expired)).status).to.equal(401)
  })

  it('keeps each account’s maps private', async () => {
    const created = await request('/api/maps', 'POST', { name: 'Private map' }, cookie)
    expect(created.status).to.equal(201)
    const map = await created.json()
    const bob = await register('bob@example.com', 'Bob')
    const otherCookie = bob.headers.get('set-cookie').split(';')[0]
    const path = '/api/maps/' + map.id
    expect(await (await request('/api/maps', 'GET', undefined, otherCookie)).json()).to.deep.equal([])
    for (const [method, suffix, body] of [
      ['GET', ''], ['GET', '/sources'], ['POST', '/duplicate'],
      ['PATCH', '', { title: 'Changed' }], ['POST', '', { title: 'Changed' }],
      ['POST', '/share', { email: 'bob@example.com' }], ['DELETE', ''],
    ]) {
      expect((await request(path + suffix, method, body, otherCookie)).status).to.equal(404)
    }
    expect((await (await request(path, 'GET', undefined, cookie)).json()).title).to.equal('Private map')
  })

  it('clears the cookie and invalidates the previous token on logout', async () => {
    const logout = await request('/api/auth/logout', 'POST', undefined, cookie)
    expect(logout.status).to.equal(204)
    expect(logout.headers.get('set-cookie')).to.include('mapmaker_token=;')
    expect((await request('/api/maps', 'GET', undefined, cookie)).status).to.equal(401)
  })
})
