import { expect } from 'chai'
import { createApp } from '../app.js'
import { saveAnswer } from '../countries.js'
import { registerUser } from './testSession.js'

describe('Country answers', () => {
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

  async function ask(question, session = cookie) {
    const response = await fetch(url + '/api/countries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: session },
      body: JSON.stringify({ question })
    })

    return { status: response.status, data: await response.json() }
  }

  it('says AI answers are turned off when there is no API key', async () => {
    const response = await ask('Which countries drive on the left?')

    expect(response.status).to.equal(503)
    expect(response.data.error).to.include('ANTHROPIC_API_KEY')
  })

  it('rejects an empty question', async () => {
    expect((await ask('   ')).status).to.equal(400)
  })

  it('rejects a question longer than 140 characters', async () => {
    expect((await ask('a'.repeat(141))).status).to.equal(400)
  })

  it('requires the user to be signed in', async () => {
    expect((await ask('Which countries drive on the left?', '')).status).to.equal(401)
  })
})

describe('Country answers from Claude', () => {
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

  async function ask(question) {
    const response = await fetch(url + '/api/countries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ question })
    })

    return { status: response.status, data: await response.json() }
  }

  it('returns the answer with only countries that are on our map', async () => {
    fakeReply = () => textReply(JSON.stringify({
      answer: 'About 75 countries drive on the left.',
      countries: ['GBR', 'JPN', 'GBR', 'MLT', 'XYZ']
    }))

    const response = await ask('Which countries drive on the left?')

    expect(response.status).to.equal(200)
    expect(response.data.title).to.equal('Which countries drive on the left?')
    expect(response.data.description).to.include('About 75 countries drive on the left.')
    expect(response.data.selectedCountries).to.deep.equal(['GBR', 'JPN'])
    expect(response.data.sources).to.deep.equal([])
    expect(response.data.answerId).to.equal(null)
  })

  it('sends the question and the map country codes to Claude', async () => {
    fakeReply = () => textReply('{"answer": "None.", "countries": []}')

    await ask('Which countries are landlocked?')

    expect(lastRequest.model).to.equal('claude-opus-5-5')
    expect(lastRequest.messages[0].content).to.equal('Which countries are landlocked?')
    expect(lastRequest.system).to.include('GBR United Kingdom')
    expect(lastRequest.output_config.format.type).to.equal('json_schema')
  })

  it('returns an empty list when Claude declines', async () => {
    fakeReply = () => ({ stop_reason: 'refusal', content: [] })

    const response = await ask('Which countries drive on the left?')

    expect(response.status).to.equal(200)
    expect(response.data.description).to.include('declined')
    expect(response.data.selectedCountries).to.deep.equal([])
  })
})

describe('Saving country answers', () => {
  it('saves the answer when the database is connected', async () => {
    const saved = []
    const fakeModel = {
      create: async (answer) => {
        saved.push(answer)
        return { ...answer, _id: '1234567890abcdef12345678' }
      }
    }

    const result = await saveAnswer({ question: 'Which countries drive on the left?' }, fakeModel, true)

    expect(result._id).to.equal('1234567890abcdef12345678')
    expect(saved[0].question).to.equal('Which countries drive on the left?')
  })

  it('skips saving when the database is not connected', async () => {
    const saved = []
    const fakeModel = {
      create: async (answer) => {
        saved.push(answer)
      }
    }

    const result = await saveAnswer({ question: 'Which countries drive on the left?' }, fakeModel, false)

    expect(result).to.equal(false)
    expect(saved).to.deep.equal([])
  })

  it('returns false instead of failing when saving fails', async () => {
    const fakeModel = {
      create: async () => {
        throw new Error('database is down')
      }
    }

    const result = await saveAnswer({ question: 'Which countries drive on the left?' }, fakeModel, true)

    expect(result).to.equal(false)
  })
})
