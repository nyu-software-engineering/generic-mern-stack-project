import { expect } from "chai"
import mongoose from "mongoose"
import Hobby from "../models/Hobby.js"
import Event from "../models/Event.js"
import hobbies from "../data/hobbies.js"
import events from "../data/events.js"
import seedData from "../scripts/seedData.js"

describe("Database seeding", function () {
    this.timeout(20000)

    before(async () => {
        if (!process.env.MONGODB_URI?.startsWith("mongodb://127.0.0.1:")) {
            throw new Error("Seed tests require in-memory MongoDB")
        }

        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "hobbyhub_seed_test"
        })
    })

    beforeEach(async () => {
        await Hobby.deleteMany({})
        await Event.deleteMany({})
    })

    after(async () => {
        await mongoose.disconnect()
    })

    it("inserts the starter hobbies and events", async () => {
        await seedData()
        const hobbyCount = await Hobby.countDocuments()
        const eventCount = await Event.countDocuments()
        expect(hobbyCount).to.equal(hobbies.length)
        expect(eventCount).to.equal(events.length)
    })

    it("does not create duplicates or overwrite existing data", async () => {
        await seedData()
        await Hobby.updateOne(
            { id: 1 },
            { $set: { members: 999 } }
        )
        await Event.updateOne(
            { id: 1 },
            { $set: { going: 15 } }
        )
        await seedData()
        const hobby = await Hobby.findOne({ id: 1 })
        const event = await Event.findOne({ id: 1 })
        expect(hobby.members).to.equal(999)
        expect(event.going).to.equal(15)
        expect(await Hobby.countDocuments()).to.equal(hobbies.length)
        expect(await Event.countDocuments()).to.equal(events.length)
    })

    it("adds missing starter records without deleting existing ones", async () => {
        await seedData()
        await Hobby.deleteOne({ id: 1 })
        await seedData()
        const hobby = await Hobby.findOne({ id: 1 })
        expect(hobby).to.exist
        expect(await Hobby.countDocuments()).to.equal(hobbies.length)
        expect(await Event.countDocuments()).to.equal(events.length)
    })
})
