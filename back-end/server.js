// Starts the server. All the routes and settings live in app.js; this file connects to the database
// and listens on a port. Kept separate so the tests can use app.js without starting a real server.
import 'dotenv/config' // loads the settings in .env into process.env
import app from './app.js'
import { connectToDatabase } from './db.js'
import cron from 'node-cron'
import { sendDueReminders } from './jobs/reminderJob.js'

// The port to listen on: from the command line (npm run dev -- 4000), then .env (PORT=4000), then 3000
const PORT = process.argv[2] || process.env.PORT || 3000

// Connect to MongoDB first, so no request arrives before the database is ready
try {
  const connection = await connectToDatabase()
  console.log(`Connected to MongoDB database "${connection.name}"`)
} catch (error) {
  console.error(`Couldn't connect to MongoDB: ${error.message}`)
  process.exit(1)
}

app.listen(PORT, () => {
  console.log(`ApplyTrack back-end running at http://localhost:${PORT}`)
})


// Email the reminders that are due: once at start, then every 15 minutes (jobs/reminderJob.js, #75)
function runReminderJob() {
  sendDueReminders()
    .then((sent) => {
      if (sent > 0) console.log(`Sent ${sent} reminder email(s)`)
    })
    .catch((error) => console.error(`Reminder emails failed: ${error.message}`))
}
runReminderJob()
cron.schedule('*/15 * * * *', runReminderJob)
