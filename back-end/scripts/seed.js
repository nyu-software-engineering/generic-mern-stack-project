import "dotenv/config"
import mongoose from "mongoose"
import seedData from "./seedData.js"
import hobbies from "../data/hobbies.js"
import events from "../data/events.js"

const seed = async () => {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing")
        }

        await mongoose.connect(process.env.MONGODB_URI)

        await seedData()

        console.log(`Seeded ${hobbies.length} hobbies and ${events.length} events`)
    } catch (error) {
        console.error("Seeding failed:", error.message)
        process.exitCode = 1
    } finally {
        await mongoose.disconnect()
    }
}

seed()