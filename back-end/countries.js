import mongoose from 'mongoose'
import Answer from './models/Answer.js'

const claudeModel = 'claude-opus-5-5'

const replyFormat = {
  type: 'json_schema',
  schema: {
    type: 'object',
    properties: {
      answer: { type: 'string' },
      countries: { type: 'array', items: { type: 'string' } }
    },
    required: ['answer', 'countries'],
    additionalProperties: false
  }
}

// Translate countries into text like "FJI Fiji," "TZA Tanzania," etc, so LLM can read map
export function listCountries(mapCountries) {
  const names = mapCountries.map(country => country.id + ' ' + country.properties.name)

  return names.join(', ')
}

export function keepMapCountries(codes, mapCountries) {
  const known = mapCountries.map(country => country.id)
  const kept = []

  for (const code of codes) {
    if (known.includes(code) && !kept.includes(code)) {
      kept.push(code)
    }
  }

  return kept
}

function questionInstructions(countryList) {
  return 'You answer questions about countries for a world map app. '
    + 'Reply with a short answer of one or two sentences and the codes of the countries that answer the question. '
    + 'Only use codes from this list: ' + countryList + '. '
    + 'If the question is not about countries, or you are not sure, return an empty list and say why in the answer.'
}

export async function askClaude(anthropic, instructions, question) {
  const response = await anthropic.messages.create({
    model: claudeModel,
    max_tokens: 16000,
    system: instructions,
    messages: [{ role: 'user', content: question }],
    output_config: {
      effort: 'low',
      format: replyFormat
    }
  }, { timeout: 20000 })

  if (response.stop_reason === 'refusal') {
    return null
  }

  for (const block of response.content) {
    if (block.type === 'text') {
      return JSON.parse(block.text)
    }
  }

  throw new Error('The AI reply had no text.')
}

// Saves answers in MongoDB when the database is connected, otherwise skips.
export async function saveAnswer(answer, model = Answer, connected = mongoose.connection.readyState === 1) {
  if (!connected) {
    return false
  }

  try {
    return await model.create(answer)
  } catch (error) {
    console.error('Could not save the answer:', error.message)
    return false
  }
}

// Sprint 3: this route asks our LLM to respond with the list of countries that answer the user's question.
export default function addCountryRoutes(app, mapCountries, anthropic, persistAnswer = saveAnswer) {
  const countryList = listCountries(mapCountries)

  app.post('/api/countries', async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : ''
    if (!question || question.length > 140) return res.status(400).json({ error: 'Enter a question of up to 140 characters.' })

    if (!anthropic) {
      return res.status(503).json({ error: 'AI answers are turned off: ANTHROPIC_API_KEY is not set on the server.' })
    }

    let reply
    try {
      reply = await askClaude(anthropic, questionInstructions(countryList), question)
    } catch (error) {
      console.error('Claude request failed:', error.message)
      return res.status(502).json({ error: 'The AI did not answer. Please try again.' })
    }

    if (!reply) {
      reply = { answer: 'The AI declined to answer this question.', countries: [] }
    }

    const answer = {
      title: question.slice(0, 80),
      description: reply.answer + ' (Answered by AI from its own knowledge, without sources. It can be wrong.)',
      selectedCountries: keepMapCountries(reply.countries, mapCountries),
      sources: [],
    }
    const saved = await persistAnswer({ ...answer, question, ownerId: req.user.id })
    res.json({ ...answer, answerId: saved ? String(saved._id) : null })
  })
}
