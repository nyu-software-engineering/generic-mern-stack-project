import Hobby from "../models/Hobby.js"
import Event from "../models/Event.js"
import hobbies from "../data/hobbies.js"
import events from "../data/events.js"

const seedData = async () => {
    for (const hobby of hobbies) {
        await Hobby.updateOne(
            { id: hobby.id },
            { $setOnInsert: hobby },
            { upsert: true }
        )
    }

    for (const event of events) {
        await Event.updateOne(
            { id: event.id },
            { $setOnInsert: event },
            { upsert: true }
        )
    }
}

export default seedData
