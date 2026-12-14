import { expect } from 'chai'
import { createApp } from '../app.js'
import Answer from '../models/Answer.js'
import Map from '../models/MapModel.js'
import { registerUser } from './testSession.js'
import { useFakeMaps } from './fakeMaps.js'

describe('Saved map sources', () => {
  let server, base, cookie, otherCookie, restoreMaps, originalFind
  const answers = []
  const question = 'Which countries are in North America?'
  const anthropic = {
    messages: {
      create: async () => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify({
          answer: 'Canada, Mexico and the United States.',
          countries: ['CAN', 'MEX', 'USA'],
        }) }],
      }),
    },
  }

  before(async () => {
    restoreMaps = useFakeMaps()
    originalFind = Answer.findOne
    Answer.findOne = async ({ _id, ownerId }) => answers.find(
      (answer) => String(answer._id) === _id && answer.ownerId === ownerId
    ) || null
    server = createApp(undefined, anthropic, async (data) => {
      const answer = new Answer(data)
      await answer.validate()
      answers.push(answer)
      return answer
    }).listen(0, '127.0.0.1')
    await new Promise(resolve => server.once('listening', resolve))
    base = `http://127.0.0.1:${server.address().port}`
    cookie = await registerUser(base)
    otherCookie = await registerUser(base, 'other@example.com')
  })

  after(async () => {
    Answer.findOne = originalFind
    restoreMaps()
    await new Promise(resolve => server.close(resolve))
  })

  async function request(path, method = 'GET', body, session = cookie) {
    const response = await fetch(base + '/api' + path, {
      method,
      headers: { 'Content-Type': 'application/json', Cookie: session },
      body: body && JSON.stringify(body),
    })
    return { status: response.status, data: await response.json() }
  }

  async function generate() {
    const answer = await request('/countries', 'POST', { question })
    expect(answer.status).to.equal(200)
    expect(answer.data.answerId).to.match(/^[a-f0-9]{24}$/)
    return answer.data
  }

  it('preserves the original AI answer after map edits and duplication', async () => {
    const answer = await generate()
    const created = await request('/maps', 'POST', {
      name: answer.title, answerId: answer.answerId, selectedCountries: ['FRA'],
    })
    expect(created.status).to.equal(201)
    expect(created.data.selectedCountries).to.deep.equal(['CAN', 'MEX', 'USA'])
    const path = '/maps/' + created.data.id
    expect((await request(path, 'PATCH', {
      title: 'Edited map', legendLabels: ['Selected', 'Other'],
      styleId: 'forest', selectedCountries: ['CAN'],
    })).status).to.equal(200)
    const saved = (await request(path)).data
    const research = (await request(path + '/sources')).data.research
    expect(research.answerId).to.equal(answer.answerId)
    expect(research.question).to.equal(question)
    expect(research.description).to.include('without sources')
    expect(research.selectedCountries).to.deep.equal(['CAN', 'MEX', 'USA'])
    expect(research.sources).to.deep.equal([])
    expect(saved.selectedCountries).to.deep.equal(['CAN'])
    expect(saved.legendLabels).to.deep.equal(['Selected', 'Other'])
    expect(saved.styleId).to.equal('forest')
    expect(saved.title).to.equal('Edited map')
    const copied = await request(path + '/duplicate', 'POST')
    expect(copied.status).to.equal(201)
    expect((await request('/maps/' + copied.data.id + '/sources')).data.research).to.deep.equal(research)
  })

  it('rejects missing or invalid answer references and keeps answers account-specific', async () => {
    const answer = await generate()
    for (const answerId of [null, 'invalid', 123]) {
      expect((await request('/maps', 'POST', { name: 'Map', answerId })).status).to.equal(400)
    }
    expect((await request('/maps', 'POST', {
      name: 'Missing', answerId: '000000000000000000000000',
    })).status).to.equal(404)
    expect((await request('/maps', 'POST', {
      name: 'Other account', answerId: answer.answerId,
    }, otherCookie)).status).to.equal(404)
  })

  it('round-trips research through the real Mongoose map schema', async () => {
    const research = {
      answerId: '1234567890abcdef12345678', question, description: 'Example answer.',
      selectedCountries: ['CAN'], sources: [{ title: 'Example source', url: 'https://example.com' }],
    }
    const map = new Map({ name: 'Example', research })
    await map.validate()
    const reopened = Map.hydrate(map.toObject())
    expect(reopened.research.toObject()).to.deep.equal(research)
    expect(new Map({ name: 'Sample' }).research).to.equal(undefined)
  })

  it('does not invent research for an ordinary sample map', async () => {
    const map = await request('/maps', 'POST', { name: 'Sample', selectedCountries: ['CAN'] })
    const sources = (await request('/maps/' + map.data.id + '/sources')).data
    expect(sources.title).to.equal('Natural Earth')
    expect(sources.research).to.equal(null)
  })
})
