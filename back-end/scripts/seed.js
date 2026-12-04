// npm run seed: reset the database in MONGODB_URI (.env) to the demo data, so you can log in as
// alex.morgan@university.example / password123. It deletes everything made while testing.
import 'dotenv/config'
import { connectToDatabase, disconnectFromDatabase } from '../db.js'
import { seedDatabase } from '../data/seed.js'

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed: NODE_ENV is production, and seeding deletes all data.')
  process.exit(1)
}

try {
  const connection = await connectToDatabase()
  const counts = await seedDatabase()
  const summary = Object.entries(counts).map(([name, count]) => `${count} ${name}`).join(', ')
  console.log(`Seeded database "${connection.name}": ${summary}`)
} catch (error) {
  console.error(`Seeding failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await disconnectFromDatabase()
}
