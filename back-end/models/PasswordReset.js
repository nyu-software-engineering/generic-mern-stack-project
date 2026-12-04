/*
 * PasswordReset: an open "forgot password" link. Collection: passwordresets.
 * Routes: routes/auth.js (Kumneger, #58)
 */
import mongoose from 'mongoose'

const passwordResetSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true }, // the random part of the reset link
  user: { type: String, ref: 'User', required: true },
  // expires: 0 is a TTL index: MongoDB deletes the document by itself once this time has passed
  expiresAt: { type: Date, required: true, expires: 0 },
})

export const PasswordReset = mongoose.model('PasswordReset', passwordResetSchema)
