import { expect } from 'chai'
import Answer from '../models/Answer.js'

describe('Answer model', () => {
  it('keeps a question with its countries and sources', async () => {
    const answer = new Answer({
      question: '  Which countries drive on the left?  ',
      selectedCountries: ['GBR', 'JPN'],
      sources: [{ title: 'Example source', url: 'https://example.com' }]
    })

    await answer.validate()
    expect(answer.question).to.equal('Which countries drive on the left?')
    expect(answer.selectedCountries).to.include('JPN')
    expect(answer.sources[0].url).to.equal('https://example.com')
  })

  it('requires a question', async () => {
    let error

    try {
      await new Answer({}).validate()
    } catch (caught) {
      error = caught
    }

    expect(error.errors.question.kind).to.equal('required')
  })
})
