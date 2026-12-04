/*
 * Event: a deadline, interview or follow-up. Collection: events.
 * Routes: routes/events.js
 */
import mongoose from 'mongoose'
import { idField, toJSON } from './shared.js'

const reminderSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: false },
    before: {
      type: String,
      enum: ['1-hour', '2-hours', '1-day', '2-days', '1-week'],
      default: '1-day',
    },
  },
  { _id: false },
)

const eventSchema = new mongoose.Schema(
  {
    _id: idField('event'),
    user: { type: String, ref: 'User', required: true, index: true },
    applicationId: { type: String, ref: 'Application', default: null },
    roundId: { type: String, default: null }, // embedded interview round on the application
    type: {
      type: String,
      enum: ['deadline', 'interview', 'follow-up', 'other'],
      default: 'deadline',
    },
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true }, // "YYYY-MM-DD"
    time: { type: String, default: '' }, // "HH:mm"
    notes: { type: String, default: '' },
    reminder: { type: reminderSchema, default: () => ({}) },
    reminderSentAt: Date, // set after sending the reminder to avoid duplicates
  },
  { timestamps: true, toJSON },
)

export const Event = mongoose.model('Event', eventSchema)
