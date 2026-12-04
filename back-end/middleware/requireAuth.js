/*
 * Runs before every private route (see app.js) and sets req.user to the logged-in user.  (#19)
 *
 * The browser sends the login token from sign up / log in in a header on every request:
 *   Authorization: Bearer <token>
 * No token, a fake or expired one, or one that was logged out -> 401, and the route never runs.
 *
 * req.user is the user's mongoose document from the database (models/User.js), so in a route:
 *   req.user.id                                    the user's id, e.g. to find their applications
 *   req.user.fullName = 'Sam'; await req.user.save()   change and save the account
 */
import { User } from '../models/index.js'
import { readToken } from '../utils/auth.js'
import { httpError } from './errors.js'

/** The token from the "Authorization: Bearer <token>" header, or null. */
export function getTokenFromRequest(req) {
  const [type, token] = (req.get('Authorization') ?? '').split(' ')
  return type === 'Bearer' && token ? token : null
}

export async function requireAuth(req, res, next) {
  const userId = await readToken(getTokenFromRequest(req))
  const user = userId && (await User.findById(userId))
  // The user may be gone even with a valid token, e.g. right after deleting the account.
  if (!user) throw httpError(401, 'Please log in to continue')
  req.user = user
  next()
}
