import { expect } from 'chai'
import { createApp } from '../app.js'
import { registerUser } from './testSession.js'

describe('AI Chat', () => {
  let server
  let url
  let cookie

  before(async () => {
    server = createApp().listen(0, '127.0.0.1')
    await new Promise(resolve => server.once('listening', resolve))
    url = `http://127.0.0.1:${server.address().port}`
    cookie = await registerUser(url)
  })

  after((done) => {
    server.close(done)
  })

  async function get(path) {
    const response = await fetch(url + path, { headers: { Cookie: cookie } })

    return {
      status: response.status,
      data: await response.json()
    }
  }

  async function post(path, data) {
    const response = await fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify(data)
    })

    return {
      status: response.status,
      data: await response.json()
    }
  }

  it('returns a greeting for the chat page', async () => {
    const response = await get('/api/chat')

    expect(response.status).to.equal(200)
    expect(response.data.greeting).to.include('Hi')
  })

  it('returns chat suggestions', async () => {
    const response = await get('/api/chat')

    expect(response.data.suggestions).to.be.an('array')
    expect(response.data.suggestions.length).to.be.greaterThan(0)
  })

  it('says AI answers are turned off when there is no API key', async () => {
    const response = await post('/api/chat', { message: 'Add all of South America' })

    expect(response.status).to.equal(503)
    expect(response.data.error).to.include('ANTHROPIC_API_KEY')
  })

  it('rejects a chat message longer than 140 characters', async () => {
    const response = await post('/api/chat', { message: 'a'.repeat(141) })

    expect(response.status).to.equal(400)
  })

  it('rejects an empty chat message', async () => {
    const response = await post('/api/chat', { message: '   ' })

    expect(response.status).to.equal(400)
    expect(response.data.error).to.equal('Enter a message.')
  })

  it('rejects a chat request with no message', async () => {
    const response = await post('/api/chat', {})

    expect(response.status).to.equal(400)
  })

  it('rejects a chat message that is not text', async () => {
    const response = await post('/api/chat', { message: 123 })
    expect(response.status).to.equal(400)
  })
})

describe('AI Chat with Claude', () => {
  let server
  let url
  let cookie
  let lastRequest
  let fakeReply

  const fakeAnthropic = {
    messages: {
      create: async (request) => {
        lastRequest = request
        return fakeReply()
      }
    }
  }

  function textReply(text) {
    return {
      stop_reason: 'end_turn',
      content: [{ type: 'text', text }]
    }
  }

  before(async () => {
    server = createApp(undefined, fakeAnthropic).listen(0, '127.0.0.1')
    await new Promise(resolve => server.once('listening', resolve))
    url = `http://127.0.0.1:${server.address().port}`
    cookie = await registerUser(url)
  })

  after((done) => {
    server.close(done)
  })

  async function send(message, selectedCountries) {
    const response = await fetch(url + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ message, selectedCountries })
    })

    return { status: response.status, data: await response.json() }
  }

  it('returns the new list of countries for the map', async () => {
    fakeReply = () => textReply(JSON.stringify({
      answer: 'I added Brazil and Argentina.',
      countries: ['FRA', 'BRA', 'ARG', 'XYZ']
    }))

    const response = await send('Add Brazil and Argentina', ['FRA'])

    expect(response.status).to.equal(200)
    expect(response.data.reply).to.equal('I added Brazil and Argentina.')
    expect(response.data.selectedCountries).to.deep.equal(['FRA', 'BRA', 'ARG'])
  })

  it('sends the message and the current countries to Claude', async () => {
    fakeReply = () => textReply('{"answer": "Done.", "countries": []}')

    await send('Remove Europe', ['FRA', 'JPN'])

    expect(lastRequest.messages[0].content).to.equal('Remove Europe')
    expect(lastRequest.system).to.include('right now are: FRA, JPN.')
  })

  it('keeps the current countries when Claude declines', async () => {
    fakeReply = () => ({ stop_reason: 'refusal', content: [] })

    const response = await send('Add Albania', ['FRA'])

    expect(response.status).to.equal(200)
    expect(response.data.reply).to.include('declined')
    expect(response.data.selectedCountries).to.deep.equal(['FRA'])
  })
})
