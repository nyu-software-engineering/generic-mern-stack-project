import express from 'express'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { searchMaps } from './mapCatalog.js'
import addAuthRoutes from './auth.js'
import addHomeRoutes from './home.js'
import addChatRoutes from './chat.js'
import addCountryRoutes from './countries.js'
import Map from './models/MapModel.js'
import Answer from './models/Answer.js'

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../front-end/dist')
const styles = ['atlas', 'blush', 'forest', 'slate']
const imageStyles = ['original', 'black-white', 'warm']
const countries = JSON.parse(readFileSync(new URL('../front-end/src/map-editor/countries-110m.json', import.meta.url), 'utf8'))
const countryIds = new Set(countries.features.map((country) => country.id))
const validCountries = (selected) => Array.isArray(selected)
  && selected.every((id) => countryIds.has(id))
  && new Set(selected).size === selected.length

export function createApp(jwtSecret = randomBytes(32).toString('hex'), anthropic = null, persistAnswer) {
  const app = express()

  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (req, res) => res.json({ ok: true, message: 'MapMaker backend is running' }))
  const requireAuth = addAuthRoutes(app, jwtSecret)
  app.use('/api', requireAuth)
  addHomeRoutes(app)
  addChatRoutes(app, countries.features, anthropic)
  addCountryRoutes(app, countries.features, anthropic, persistAnswer)
  const findMap = (req) => Map.findOne({ id: req.params.id, ownerId: req.user.id })
  const nextNumber = async (ownerId) => {
    const maps = await Map.find({ ownerId })
    let highest = 0
    for (const map of maps) {
      if (map.number > highest) highest = map.number
    }
    return highest + 1
  }
  app.get('/api/maps', async (req, res) => res.json(await Map.find({ ownerId: req.user.id })))

  app.post('/api/maps', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : ''
    if (!name) return res.status(400).json({ error: 'Enter a map name.' })
    let { selectedCountries: selected = [] } = req.body || {}
    let research
    const answerId = req.body?.answerId
    if (answerId !== undefined) {
      if (typeof answerId !== 'string' || !/^[a-f0-9]{24}$/i.test(answerId)) {
        return res.status(400).json({ error: 'Invalid answer reference.' })
      }
      const answer = await Answer.findOne({ _id: answerId, ownerId: req.user.id })
      if (!answer) return res.status(404).json({ error: 'Answer not found.' })
      selected = answer.selectedCountries
      research = {
        answerId, question: answer.question, description: answer.description,
        selectedCountries: [...selected], sources: answer.sources.map(({ title, url }) => ({ title, url })),
      }
    }
    if (!validCountries(selected)) {
      return res.status(400).json({ error: 'Invalid country selection.' })
    }
    const styleId = styles.includes(req.body?.styleId) ? req.body.styleId : 'atlas'
    const number = await nextNumber(req.user.id)
    const map = await Map.create({ number, id: String(number), name, title: name,
      ownerId: req.user.id, asset: null, selectedCountries: selected, styleId, research })
    
    res.status(201).json(map)
  })
  app.get('/api/maps/:id', async(req, res) => {
    const map = await findMap(req)
    return map ? res.json(map) : res.status(404).json({ error: 'Map not found.' })
  })

  app.get('/api/maps/:id/sources', async(req, res) => {
    const map = await findMap(req)
    if (!map) return res.status(404).json({ error: 'Map not found.' })
    if (map.asset) return res.json({
      title: map.asset.title, provider: map.asset.provider, creator: map.asset.author,
      license: map.asset.license, licenseUrl: map.asset.licenseUrl, url: map.asset.pageUrl,
    })
    res.json({
      title: 'Natural Earth',
      description: 'World country boundaries from the 1:110m Admin 0 Countries dataset (public domain). This is the source of the map geometry, not evidence for country selections.',
      url: 'https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/',
      research: map.research || null,
    })
  })

  app.post('/api/maps/:id/duplicate', async(req, res) => {
    const original = await findMap(req)
    if (!original) return res.status(404).json({ error: 'Map not found.' })
    const number = await nextNumber(req.user.id)
    const name = original.name + ' (copy)'
    const data=original.toObject()
    delete data._id
    const map = await Map.create({ ...data,number, id: String(number), name, title: name,
     collaborators: [] })
    res.status(201).json(map)
  })

  app.delete('/api/maps/:id', async (req, res) => {
     const map = await Map.findOneAndDelete({
    id: req.params.id,
    ownerId: req.user.id
  })

    if (!map) return res.status(404).json({ error: 'Map not found.' })
    res.sendStatus(204)
  })

   async function updateMap(req, res) {
    const map = await findMap(req)
    if (!map) return res.status(404).json({ error: 'Map not found.' })
    const changes = req.body || {}
    const title = changes.title ?? changes.name
    if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.trim().length > 80)) {
      return res.status(400).json({ error: 'Enter a map title of up to 80 characters.' })
    }
    if (changes.subtitle !== undefined && (typeof changes.subtitle !== 'string' || changes.subtitle.length > 160)) {
      return res.status(400).json({ error: 'Invalid subtitle.' })
    }
    if (changes.styleId !== undefined && !styles.includes(changes.styleId)) {
      return res.status(400).json({ error: 'Invalid map style.' })
    }
    if (changes.imageStyle !== undefined && !imageStyles.includes(changes.imageStyle)) {
      return res.status(400).json({ error: 'Invalid image style.' })
    }
    if (changes.selectedCountries !== undefined && !validCountries(changes.selectedCountries)) {
      return res.status(400).json({ error: 'Invalid country selection.' })
    }
    if (changes.legendLabels !== undefined && (!Array.isArray(changes.legendLabels)
      || changes.legendLabels.length !== 2
      || changes.legendLabels.some((label) => typeof label !== 'string' || !label.trim() || label.length > 48))) {
      return res.status(400).json({ error: 'Enter two legend labels of up to 48 characters.' })
    }
    const fields = ['subtitle', 'styleId', 'imageStyle', 'selectedCountries', 'legendLabels']
    for (const field of fields) {
      if (changes[field] !== undefined) map[field] = changes[field]
    }
    if (title !== undefined) map.title = map.name = title.trim()
    await map.save()
    res.json(map)
  }
  app.patch('/api/maps/:id', updateMap)
  app.post('/api/maps/:id', updateMap)

  app.post('/api/maps/:id/share', async(req, res) => {
    const map = await findMap(req)
    if (!map) return res.status(404).json({ error: 'Map not found.' })
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email.' })
    if (!map.collaborators) map.collaborators = []
    if (!map.collaborators.includes(email)) map.collaborators.push(email)
    await map.save()
    res.json(map)
  })

  app.post('/api/search', (req, res) => {
    const query = req.body?.query
    if (typeof query !== 'string' || query.length > 140) {
      return res.status(400).json({ error: 'Enter a search of up to 140 characters.' })
    }
    res.json(searchMaps(query))
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }))
  app.use(express.static(dist))
  app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    res.status(err.status || 502).json({ error: err.status === 400 ? 'Invalid JSON.' : 'Service temporarily unavailable.' })
  })
  return app
}
