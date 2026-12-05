/*
 * Tests for the reminder emails job (#75).
 * Owner: Estifanos
 * In the tests, emails go to nodemailer's fake sender, so nothing is really sent.
 */
import { expect } from 'chai'
import { sendDueReminders } from '../jobs/reminderJob.js'
import { Application, Event, User } from '../models/index.js'
import { DEMO_USER_ID } from './helpers.js'

// A fixed "now" after all the demo data, so only the reminders made in these tests are due
const NOW = new Date('2030-01-01T09:00')

/** An interview at 10:00 on that day, reminded 1 day before, so it is due at NOW. */
function addInterviewAt10() {
  return Event.create({
    _id: 'event-job',
    user: DEMO_USER_ID,
    applicationId: 'app-1',
    type: 'interview',
    title: 'Stripe interview',
    date: '2030-01-01',
    time: '10:00',
    reminder: { enabled: true, before: '1-day' },
  })
}

describe('reminder emails job (#75)', () => {
  it('emails a due reminder and remembers that it was sent', async () => {
    await addInterviewAt10()
    expect(await sendDueReminders(NOW)).to.equal(1)
    expect((await Event.findById('event-job')).reminderSentAt).to.deep.equal(NOW)
  })

  it('does not send the same reminder twice', async () => {
    await addInterviewAt10()
    await sendDueReminders(NOW)
    expect(await sendDueReminders(NOW)).to.equal(0)
  })

  it('emails an offer reminder before its respond-by date', async () => {
    await Application.updateOne(
      { _id: 'app-1' },
      { offer: { respondBy: '2030-01-01', remindBefore: '1-day', decision: 'pending' } },
    )
    expect(await sendDueReminders(NOW)).to.equal(1)
    expect((await Application.findById('app-1')).offer.reminderSentAt).to.deep.equal(NOW)
  })

  it('sends nothing for reminder types the user turned off', async () => {
    await addInterviewAt10()
    await User.updateOne({ _id: DEMO_USER_ID }, { 'notificationSettings.interviewReminders': false })
    expect(await sendDueReminders(NOW)).to.equal(0)
  })
})