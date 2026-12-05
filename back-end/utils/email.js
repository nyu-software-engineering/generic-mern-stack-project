/*
 * Sends emails, used for the reminder emails (#75).
 * Owner: Estifanos
 *
 * Uses the team Gmail from .env: EMAIL_USER and EMAIL_PASS (a Gmail App Password, not the normal one).
 * When they're missing, and always in the tests, emails are only built and never really sent,
 * so the app still works without an email account.
 */
import nodemailer from 'nodemailer'

let transporter = null

/** The connection used to send: Gmail when it's set up, otherwise a fake one that sends nothing. */
function getTransporter() {
  if (transporter) return transporter
  const { EMAIL_USER, EMAIL_PASS, NODE_ENV } = process.env
  transporter =
    EMAIL_USER && EMAIL_PASS && NODE_ENV !== 'test'
      ? nodemailer.createTransport({ service: 'gmail', auth: { user: EMAIL_USER, pass: EMAIL_PASS } })
      : nodemailer.createTransport({ jsonTransport: true })
  return transporter
}

/** Sends one email. Returns nodemailer's result (with the fake sender, result.message is the email as JSON). */
export async function sendEmail({ to, subject, text }) {
  const from = `ApplyTrack <${process.env.EMAIL_USER || 'reminders@applytrack.example'}>`
  return getTransporter().sendMail({ from, to, subject, text })
}