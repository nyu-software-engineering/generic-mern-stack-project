/*
 * LoggedOutToken: a login token that was logged out and must not work again. Collection: loggedouttokens.
 * Routes: routes/auth.js (log out) and middleware/requireAuth.js (Kumneger, #14, #19)
 */
import mongoose from 'mongoose'

const loggedOutTokenSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  // When the token would have expired anyway. MongoDB deletes the document after that (TTL index),
  // so this collection doesn't grow forever.
  expiresAt: { type: Date, required: true, expires: 0 },
})

export const LoggedOutToken = mongoose.model('LoggedOutToken', loggedOutTokenSchema)
