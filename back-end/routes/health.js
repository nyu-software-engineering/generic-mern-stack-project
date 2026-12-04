/*
 * GET /api/health: answers "is the server running, and is it connected to the database?".
 * Also a complete small example of a router.
 */
import { Router } from 'express'
import { isDatabaseConnected } from '../db.js'

const router = Router()

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    database: isDatabaseConnected() ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  })
})

export default router
