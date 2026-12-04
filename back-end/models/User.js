/*
 * User: one account. Collection: users.
 * Routes: routes/auth.js and routes/users.js (Kumneger, Estifanos for notification settings)
 */
import mongoose from 'mongoose'
import { idField, toJSON } from './shared.js'

const notificationSettingsSchema = new mongoose.Schema(
  {
    deadlineReminders: { type: Boolean, default: true },
    interviewReminders: { type: Boolean, default: true },
    followUpReminders: { type: Boolean, default: true },
    defaultReminder: { type: String, default: '1-day' },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    _id: idField('user'),
    fullName: { type: String, required: true, trim: true },
    // Saved in lower case, so "Sam@Example.com" and "sam@example.com" are the same account.
    // unique: MongoDB itself refuses a second account with the same email.
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true }, // bcrypt hash, never the password itself
    avatarUrl: { type: String, default: '' },
    notificationSettings: { type: notificationSettingsSchema, default: () => ({}) },
  },
  {
    timestamps: true, // adds createdAt and updatedAt
    // Never send the password hash to the browser, even if a route sends the whole user
    toJSON: {
      ...toJSON,
      transform: (doc, json) => {
        const { passwordHash: _hidden, ...safe } = toJSON.transform(doc, json)
        return safe
      },
    },
  },
)

export const User = mongoose.model('User', userSchema)
