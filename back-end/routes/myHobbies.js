import { randomInt } from "node:crypto"
import { setTimeout as wait } from "node:timers/promises"
import express from "express"
import User from "../models/User.js"
import Hobby from "../models/Hobby.js"
import Event from "../models/Event.js"
import requireAuth from "../middleware/requireAuth.js"

const router = express.Router()

const eventIdLimit = 2 ** 47
let nextLookupTime = 0

async function findCoordinates(location) {
  try {
    const saved = await Event.findOne({
      location,
      latitude: { $ne: null },
      longitude: { $ne: null }
    }).select("latitude longitude")
    if (saved) {
      return { latitude: saved.latitude, longitude: saved.longitude }
    }

    // Allow at most one lookup per second and skip long waits.
    const now = Date.now()
    const lookupTime = Math.max(now, nextLookupTime)
    const delay = lookupTime - now
    if (delay > 3000) return {}

    nextLookupTime = lookupTime + 1100
    if (delay > 0) await wait(delay)

    const url = new URL(process.env.GEOCODING_URL || "https://nominatim.openstreetmap.org/search")
    url.search = new URLSearchParams({ q: location, format: "jsonv2", limit: 1 })
    const response = await fetch(url, {
      headers: {
        "User-Agent": "HobbyHub-NYU/1.0 (https://github.com/agile-students-fall2026/generic-mern-stack-project-hobbyhub)"
      },
      signal: AbortSignal.timeout(4000)
    })
    if (!response.ok) return {}
    const [place] = await response.json()
    if (!place?.lat || !place.lon) return {}
    const latitude = Number(place.lat)
    const longitude = Number(place.lon)
    if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
      return { latitude, longitude }
    }
  } catch {
    // A location lookup failure should not prevent saving the event.
  }
  return {}
}

router.post("/events", requireAuth, async (req, res) => {
  const { title, hobbyId, location, date, capacity, description = "" } = req.body || {}
  if (
    typeof title !== "string" || !title.trim() ||
    typeof location !== "string" || !location.trim() ||
    typeof description !== "string" || !Number.isSafeInteger(hobbyId) ||
    !Number.isSafeInteger(capacity) || capacity < 1 ||
    typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date + "Z"))
  ) {
    return res.status(400).json({ error: "Invalid event details" })
  }

  try {
    const user = await User.findById(req.user.userId)
    if (!user) return res.status(401).json({ error: "User not found" })

    const hobby = await Hobby.findOne({ id: hobbyId })
    if (!hobby) return res.status(404).json({ error: "Hobby not found" })

    const coordinates = await findCoordinates(location.trim())

    // Keep the time entered by the host regardless of the server's time zone.
    const start = new Date(date + "Z")
    const event = await Event.create({
      id: randomInt(1, eventIdLimit),
      title,
      hobbyId,
      hobby: hobby.name,
      host: user.name,
      location: location.trim(),
      capacity,
      description,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      day: start.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
      time: start.toLocaleString("en-US", {
        weekday: "short", month: "short", day: "numeric",
        hour: "numeric", minute: "2-digit", timeZone: "UTC"
      })
    })

    try {
      user.hostedEvents.push(event._id)
      await user.save()
    } catch (error) {
      await Event.deleteOne({ _id: event._id })
      throw error
    }
    res.status(201).json(event)
  } catch (error) {
    res.status(500).json({ error: "Unable to create event" })
  }
})

// Get the user's joined hobbies and events
router.get("/my-hobbies", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)
      .populate("hobbies")
      .populate("joinedEvents")
      .populate("hostedEvents")

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    res.json({
      joinedHobbies: user.hobbies,
      upcomingEvents: user.joinedEvents,
      hosting: user.hostedEvents
    })
  } catch (error) {
    res.status(500).json({ error: "Unable to load My Hobbies" })
  }
})

 // Leave a hobby
router.post("/my-hobbies/:id/leave", requireAuth, async (req, res) => {
  try {
    const hobby = await Hobby.findOne({ id: Number(req.params.id) })

    if (!hobby) {
      return res.status(404).json({ error: "Hobby not found" })
    }

    const user = await User.findById(req.user.userId)

    if (!user || !user.hobbies.some(id => id.equals(hobby._id))) {
      return res.status(404).json({ error: "Joined hobby not found" })
    }

    user.hobbies.pull(hobby._id)
    await user.save()

    await Hobby.updateOne(
      { _id: hobby._id, members: { $gt: 0 } },
      { $inc: { members: -1 } }
    )

    res.json({ hobbyId: hobby.id, left: true })
  } catch (error) {
    res.status(500).json({ error: "Unable to leave hobby" })
  }
})

// Leave an event
router.post("/my-events/:id/leave", requireAuth, async (req, res) => {
  try {
    const event = await Event.findOne({ id: Number(req.params.id) })

    if (!event) {
      return res.status(404).json({ error: "Event not found" })
    }

    const user = await User.findById(req.user.userId)

    if (!user || !user.joinedEvents.some(id => id.equals(event._id))) {
      return res.status(404).json({ error: "Joined event not found" })
    }

    user.joinedEvents.pull(event._id)
    await user.save()

    await Event.updateOne(
      { _id: event._id, going: { $gt: 0 } },
      { $inc: { going: -1 } }
    )

    res.json({ eventId: event.id, left: true })
  } catch (error) {
    res.status(500).json({ error: "Unable to leave event" })
  }
})


 // Edit a hosted event
router.post("/my-events/:id/edit", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    const event = await Event.findOne({
      id: Number(req.params.id),
      _id: { $in: user.hostedEvents }
    })

    if (!event) {
      return res.status(404).json({ error: "Hosted event not found" })
    }

    const { title, day, time, location } = req.body

    if (
      typeof title !== "string" || !title.trim() ||
      typeof day !== "string" || !day.trim() ||
      typeof time !== "string" || !time.trim() ||
      typeof location !== "string" || !location.trim()
    ) {
      return res.status(400).json({ error: "Invalid event details" })
    }

    event.title = title.trim()
    event.day = day.trim()
    event.time = time.trim()
    if (event.location !== location.trim() || event.latitude == null) {
      event.location = location.trim()
      const coordinates = await findCoordinates(event.location)
      event.latitude = coordinates.latitude
      event.longitude = coordinates.longitude
    }

    await event.save()

    res.json(event)
  } catch (error) {
    res.status(500).json({ error: "Unable to edit event" })
  }
})


// Delete a hosted event
router.post("/my-events/:id/delete", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId)

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    const event = await Event.findOne({
      id: Number(req.params.id),
      _id: { $in: user.hostedEvents }
    })

    if (!event) {
      return res.status(404).json({ error: "Hosted event not found" })
    }

    await Event.deleteOne({ _id: event._id })

    await User.updateMany(
      {},
      {
        $pull: {
          hostedEvents: event._id,
          joinedEvents: event._id
        }
      }
    )

    res.json({ eventId: event.id, deleted: true })
  } catch (error) {
    res.status(500).json({ error: "Unable to delete event" })
  }
})

export default router
