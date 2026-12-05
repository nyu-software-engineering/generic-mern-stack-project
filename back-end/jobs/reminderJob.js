/*
 * Emails the reminders that are due (#75).
 * Owner: Estifanos
 *
 * server.js runs sendDueReminders() every 15 minutes. For each user it works out which reminders are due
 * (utils/reminders.js), emails the ones not sent yet, and saves reminderSentAt so each is sent only once.
 */
import { Application, Event, User } from '../models/index.js'
import { sendEmail } from '../utils/email.js'
import { getDueReminders } from '../utils/reminders.js'

/** Emails every due reminder that wasn't sent yet. Returns how many emails were sent. */
export async function sendDueReminders(now = new Date()) {
  let sent = 0

  for (const user of await User.find()) {
    const [events, applications] = await Promise.all([
      Event.find({ user: user.id }),
      Application.find({ user: user.id }),
    ])
    const due = getDueReminders({ events, applications, settings: user.notificationSettings, now })

    for (const reminder of due) {
      // The saved event or application the reminder came from, and the part that remembers it was sent
      const doc =
        reminder.kind === 'event'
          ? events.find((event) => event.id === reminder.id)
          : applications.find((application) => application.id === reminder.id)
      const target = reminder.kind === 'event' ? doc : doc.offer
      if (target.reminderSentAt) continue

      const when = new Date(reminder.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
      await sendEmail({
        to: user.email,
        subject: `Reminder: ${reminder.title}`,
        text: `Hi ${user.fullName},\n\nThis is your ApplyTrack reminder: ${reminder.title}, on ${when}.\n\nOpen ApplyTrack to see the details.`,
      })

      target.reminderSentAt = now
      await doc.save()
      sent += 1
    }
  }

  return sent
}