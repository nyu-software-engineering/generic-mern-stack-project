/*
 * Application: one job or internship application. Collection: applications.
 * Routes: routes/applications.js (Bertin, Estifanos, Ryan), routes/statistics.js and routes/export.js
 */
import mongoose from 'mongoose'
import { idField, toJSON } from './shared.js'

const recruiterSchema = new mongoose.Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    phone: { type: String, default: '' },
  },
  { _id: false },
)

const statusChangeSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    date: { type: String, required: true }, // "YYYY-MM-DD"
  },
  { _id: false },
)

const interviewRoundSchema = new mongoose.Schema(
  {
    _id: idField('round'),
    name: { type: String, required: true, trim: true },
    type: { type: String, default: '' },
    date: { type: String, default: '' },
    interviewer: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { toJSON },
)

const offerSchema = new mongoose.Schema(
  {
    baseSalary: String,
    signingBonus: String,
    startDate: String,
    location: String,
    respondBy: String, // "YYYY-MM-DD"
    remindBefore: String, // e.g. "2-days"
    decision: String, // pending, accepted or declined
    notes: String,
    reminderSentAt: Date, // set once the reminder email is sent, so it isn't sent twice
  },
  { _id: false },
)

const applicationSchema = new mongoose.Schema(
  {
    _id: idField('app'),
    user: { type: String, ref: 'User', required: true, index: true }, // the account it belongs to
    company: { type: String, required: true, trim: true },
    position: { type: String, required: true, trim: true },
    location: { type: String, default: '' },
    jobType: { type: String, default: '' },
    status: {
      type: String,
      enum: ['applied', 'online-assessment', 'recruiter-screen', 'interview', 'offer', 'rejected'],
      default: 'applied',
    },
    dateApplied: { type: String, default: '' }, // "YYYY-MM-DD"
    jobPostingUrl: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    recruiters: { type: [recruiterSchema], default: [] },
    resume: { type: mongoose.Schema.Types.Mixed, default: null }, // { fileName, url, uploadedAt } or null
    notes: { type: String, default: '' },
    archived: { type: Boolean, default: false },
    statusHistory: { type: [statusChangeSchema], default: [] },
    interviewRounds: { type: [interviewRoundSchema], default: [] },
    offer: { type: offerSchema, default: null },
  },
  { timestamps: true, toJSON },
)

export const Application = mongoose.model('Application', applicationSchema)