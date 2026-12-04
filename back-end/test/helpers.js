/*
 * Shared helpers for tests.
 */
import { createToken } from '../utils/auth.js'

/** The demo account (alex.morgan@university.example) that data/seed.js loads before every test. */
export const DEMO_USER_ID = 'user-1'

/**
 * The header that logs a request in as the demo user (or the given user). Private routes need it:
 *   request.execute(app).get('/api/applications').set(authHeader())
 */
export function authHeader(user = { id: DEMO_USER_ID }) {
  return { Authorization: `Bearer ${createToken(user)}` }
}
