import { askClaude, keepMapCountries, listCountries } from './countries.js'

const chat = {
  greeting: 'Hi! Tell me what you want to change on your map.',
  suggestions: [
    'Make it green',
    'Make it pink',
    'Title: My Trip',
  ],
}

function changeInstructions(countryList, selected) {
  let current = 'none'
  if (selected.length > 0) {
    current = selected.join(', ')
  }

  return 'You change which countries are highlighted on a world map app. '
    + 'The map has these countries: ' + countryList + '. '
    + 'The highlighted countries right now are: ' + current + '. '
    + 'Reply with one short sentence about what you did, and the full list of codes that should be highlighted after the change. '
    + 'If the message is a question about the highlighted countries, answer it and return the current list unchanged. '
    + 'If the message is not about countries, return the current list unchanged and say that you can only add or remove countries.'
}

export default function addChatRoutes(app, mapCountries, anthropic) {
  const countryList = listCountries(mapCountries)

  app.get('/api/chat', (req, res) => res.json(chat))
  app.post('/api/chat', async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : ''
    if (!message) return res.status(400).json({ error: 'Enter a message.' })
    if (message.length > 140) return res.status(400).json({ error: 'Enter a message of up to 140 characters.' })

    if (!anthropic) {
      return res.status(503).json({ error: 'AI answers are turned off: ANTHROPIC_API_KEY is not set on the server.' })
    }

    let selected = []
    if (Array.isArray(req.body.selectedCountries)) {
      selected = keepMapCountries(req.body.selectedCountries, mapCountries)
    }

    let reply
    try {
      reply = await askClaude(anthropic, changeInstructions(countryList, selected), message)
    } catch (error) {
      console.error('Claude request failed:', error.message)
      return res.status(502).json({ error: 'The AI did not answer. Please try again.' })
    }

    if (!reply) {
      return res.json({ reply: 'The AI declined to change the map.', selectedCountries: selected })
    }

    res.json({ reply: reply.answer, selectedCountries: keepMapCountries(reply.countries, mapCountries) })
  })
}
