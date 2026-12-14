
import bcrypt from 'bcryptjs'
import { randomBytes, createHash } from 'node:crypto'
import { SignJWT, jwtVerify } from 'jose'
import { createUserStore } from './authStore.js'

const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
const validPasswordLength = (password) => password.length >= 8 && Buffer.byteLength(password, 'utf8') <= 72

export default function addAuthRoutes(app, jwtSecret) {
  const store = createUserStore()
  const resetTokens = new Map()
  const secret = new TextEncoder().encode(jwtSecret)
  const cookie = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/'
  }

  function publicUser(user) {
    return {
      id: String(user.id || user._id),
      username: user.username
    }
  }

  async function signIn(res, user, status, message) {
    const token = await new SignJWT({ version: user.tokenVersion })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(publicUser(user).id)
      .setIssuer('mapmaker')
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(secret)

    res.cookie('mapmaker_token', token, {
      ...cookie,
      maxAge: 60 * 60 * 1000
    })

    return res.set('Cache-Control', 'no-store')
      .status(status)
      .json({ message, ...publicUser(user) })
  }

  async function requireAuth(req, res, next) {
    res.set('Cache-Control', 'no-store')

    let payload

    try {
      const token = req.headers.cookie?.split(';')
        .map(part => part.trim())
        .find(part => part.startsWith('mapmaker_token='))
        ?.slice('mapmaker_token='.length)

      const verified = await jwtVerify(token, secret, {
        algorithms: ['HS256'],
        issuer: 'mapmaker',
        requiredClaims: ['sub', 'exp', 'iat']
      })

      payload = verified.payload
    } catch {
      return res.status(401).json({ message: 'Please sign in.' })
    }

    try {
      const user = await store.findById(payload.sub)

      if (user && user.tokenVersion === payload.version) {
        req.user = user
        return next()
      }

      return res.status(401).json({ message: 'Please sign in.' })
    } catch (error) {
      return next(error)
    }
  }

  app.post(['/api/register', '/api/auth/register'], async (req, res, next) => {
    const { username, email, password } = req.body || {}

    if (
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({ message: 'Please complete all fields.' })
    }

    if (!username.trim() || !validEmail(email) || !validPasswordLength(password)) {
      return res.status(400).json({
        message: 'Enter a name, valid email, and password of at least 8 characters and at most 72 bytes.'
      })
    }

    const cleanEmail = email.trim().toLowerCase()

    try {
      if (await store.findByEmail(cleanEmail)) {
        return res.status(409).json({
          message: 'This email is already registered.'
        })
      }

      const passwordHash = await bcrypt.hash(password, 10)

      const user = await store.create({
        username: username.trim(),
        email: cleanEmail,
        passwordHash,
        tokenVersion: 0
      })

      return await signIn(res, user, 201, 'Account created.')
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          message: 'This email is already registered.'
        })
      }

      return next(error)
    }
  })

  app.post(['/api/login', '/api/auth/login'], async (req, res, next) => {
    const { email, password } = req.body || {}

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        message: 'Enter your email and password.'
      })
    }

    try {
      const user = await store.findByEmail(email.trim().toLowerCase())
      const validPassword = user
        ? await bcrypt.compare(password, user.passwordHash)
        : false

      if (!validPassword) {
        return res.status(401).json({
          message: 'Incorrect email or password.'
        })
      }

      return await signIn(res, user, 200, 'Signed in.')
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json(publicUser(req.user))
  })

  app.post('/api/auth/logout', requireAuth, async (req, res, next) => {
    try {
      req.user.tokenVersion++
      await store.save(req.user)

      return res.clearCookie('mapmaker_token', cookie).sendStatus(204)
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/forgot-password', async (req, res, next) => {
    const { email } = req.body || {}

    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        message: 'Please enter your email.'
      })
    }

    try {
      const user = await store.findByEmail(email.trim().toLowerCase())

      if (user) {
        const token = randomBytes(32).toString('hex')
        const tokenHash = createHash('sha256')
          .update(token)
          .digest('hex')

        resetTokens.set(tokenHash, {
          email: user.email,
          expires: Date.now() + 15 * 60 * 1000
        })

        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173'
        console.log(
          'Development password reset link: ' + clientUrl + '/reset-password?token=' + token
        )
      }

      return res.json({
        message: 'If the account exists, check the backend terminal for the development reset link.'
      })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/reset-password', async (req, res, next) => {
    const { token, newPassword } = req.body || {}

    if (
      typeof token !== 'string' ||
      typeof newPassword !== 'string' ||
      !validPasswordLength(newPassword)
    ) {
      return res.status(400).json({
        message: 'Invalid request or password is too short or too long (8 characters minimum, 72 bytes maximum).'
      })
    }

    const tokenHash = createHash('sha256')
      .update(token)
      .digest('hex')

    const reset = resetTokens.get(tokenHash)

    if (!reset || Date.now() > reset.expires) {
      resetTokens.delete(tokenHash)
      return res.status(400).json({
        message: 'Reset link is invalid or expired.'
      })
    }

    try {
      const user = await store.findByEmail(reset.email)

      if (!user) {
        resetTokens.delete(tokenHash)
        return res.status(400).json({
          message: 'Reset link is invalid.'
        })
      }

      user.passwordHash = await bcrypt.hash(newPassword, 10)
      user.tokenVersion++

      await store.save(user)

      for (const [key, value] of resetTokens) {
        if (value.email === user.email) {
          resetTokens.delete(key)
        }
      }

      return res.json({
        message: 'Password successfully updated.'
      })
    } catch (error) {
      return next(error)
    }
  })

  return requireAuth
}