
const express = require('express')
const Booking = require('./models/Booking')
const Service = require('./Service')
const router = express.Router()
const editable = ['requested', 'confirmed']
const validStatuses = ['requested', 'confirmed', 'completed', 'cancelled', 'declined']

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const minutes = value => { const [h, m] = value.split(':').map(Number); return h * 60 + m }
const timeLabel = value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
const validServiceId = id => (typeof id === 'string' && /^\d+$/.test(id) || typeof id === 'number') && Number.isSafeInteger(Number(id)) && Number(id) > 0
const getService = id => validServiceId(id) ? Service.findOne({ id: Number(id) }) : null
const validTime = value => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)

const isFuture = (date, time) => {
  const campusNow = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date()).replace(' ', 'T')

  return `${date}T${time}` > campusNow
}

const offeredSlots = (service, date) => {
  if (!service || service.status !== 'Active' || !service.availability) return []
  const { days, startTime, endTime } = service.availability
  if (!Array.isArray(days) || !days.includes(weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()])) return []
  if (!validTime(startTime) || !validTime(endTime)) return []

  const slots = []

  for (let t = minutes(startTime); t + 30 <= minutes(endTime); t += 30) {
    const time = timeLabel(t)
    if (isFuture(date, time)) slots.push(time)
  }

  return slots
}

// Persist provider availability through the existing Edit Listing endpoint.
router.patch('/services/:serviceId/availability', async (req, res) => {
  const service = await getService(req.params.serviceId)
  if (!service) return res.status(404).json({ error: 'Service not found.' })
  const { days, startTime, endTime } = req.body || {}

  if (!Array.isArray(days) || !days.length || days.some(day => !weekdays.includes(day)) ||
      !validTime(startTime) || !validTime(endTime) ||
      minutes(startTime) >= minutes(endTime) || minutes(endTime) > 1440) {
    return res.status(400).json({ error: 'Invalid service availability.' })
  }

  service.availability = { days, startTime, endTime }
  await service.save()
  res.json(service.availability)
})

const isValidDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value

const activeFilter = (serviceId, date, excludeId) => ({
  serviceId: String(Number(serviceId)), date, status: { $in: editable },
  ...(excludeId ? { id: { $ne: excludeId } } : {})
})

const isTaken = (serviceId, date, time, excludeId) => Booking.exists({ ...activeFilter(serviceId, date, excludeId), time })

// Keep this route before /:id, so 'availability' is not interpreted as a booking ID.
router.get('/availability', async (req, res) => {
  const { serviceId, date, excludeBookingId } = req.query

  if (!validServiceId(serviceId) || !isValidDate(date) || (excludeBookingId !== undefined && typeof excludeBookingId !== 'string')) {
    return res.status(400).json({ error: 'Valid serviceId and date (YYYY-MM-DD) are required.' })
  }

  const service = await getService(serviceId)
  if (!service) return res.status(404).json({ error: 'Service not found.' })

  const taken = await Booking.find(activeFilter(serviceId, date, excludeBookingId)).distinct('time')
  res.json({ serviceId: String(service.id), date, slots: offeredSlots(service, date).filter(time => !taken.includes(time)) })
})

router.get('/', async (req, res) => res.json(await Booking.find()))

router.get('/:id', async (req, res) => {
  const booking = await Booking.findOne({ id: req.params.id })
  if (!booking) return res.status(404).json({ error: 'Booking not found.' })
  res.json(booking)
})

router.post('/', async (req, res) => {
  const { serviceId, date, time, notes = '' } = req.body || {}

  if (!validServiceId(serviceId) || !isValidDate(date) || !validTime(time) || typeof notes !== 'string') {
    return res.status(400).json({ error: 'Valid serviceId, date (YYYY-MM-DD), time (HH:MM), and notes are required.' })
  }

  if (!isFuture(date, time)) {
    return res.status(400).json({ error: 'Booking time must be in the future.' })
  }

  if (!offeredSlots(await getService(serviceId), date).includes(time)) return res.status(400).json({ error: 'Time is not an offered slot.' })
  if (await isTaken(serviceId, date, time)) return res.status(409).json({ error: 'This time slot is already booked.' })

  const booking = await Booking.create({ serviceId: String(Number(serviceId)), status: 'requested', date, time, notes })
  res.status(201).json(booking)
})

router.patch('/:id', async (req, res) => {
  const booking = await Booking.findOne({ id: req.params.id })
  if (!booking) return res.status(404).json({ error: 'Booking not found.' })

  const changes = req.body || {}
  const keys = Object.keys(changes)

  if (!keys.length || keys.some(key => !['date', 'time', 'notes', 'status'].includes(key))) {
    return res.status(400).json({ error: 'Unsupported booking update.' })
  }

  if (!editable.includes(booking.status)) return res.status(409).json({ error: 'This booking cannot be changed.' })

  if (!isFuture(booking.date, booking.time)) {
    return res.status(409).json({ error: 'This booking has expired and cannot be changed.' })
  }

  if (changes.status !== undefined && !validStatuses.includes(changes.status)) return res.status(400).json({ error: 'Invalid status.' })
  if (changes.date !== undefined && (typeof changes.date !== 'string' || !isValidDate(changes.date))) return res.status(400).json({ error: 'Invalid date.' })
  if (changes.time !== undefined && !validTime(changes.time)) return res.status(400).json({ error: 'Invalid time.' })
  if (changes.notes !== undefined && typeof changes.notes !== 'string') return res.status(400).json({ error: 'Invalid notes.' })

  if (changes.date !== undefined || changes.time !== undefined) {
    if (!isFuture(changes.date ?? booking.date, changes.time ?? booking.time)) {
      return res.status(400).json({ error: 'Booking time must be in the future.' })
    }
  }

  if ((changes.date !== undefined || changes.time !== undefined || changes.notes !== undefined) && changes.status && changes.status !== 'requested') return res.status(400).json({ error: 'Rescheduling must set status to requested.' })

  if ((changes.date !== undefined || changes.time !== undefined) && !offeredSlots(await getService(booking.serviceId), changes.date ?? booking.date).includes(changes.time ?? booking.time)) return res.status(400).json({ error: 'Time is not an offered slot.' })

  if ((changes.date !== undefined || changes.time !== undefined) && await isTaken(booking.serviceId, changes.date ?? booking.date, changes.time ?? booking.time, booking.id)) return res.status(409).json({ error: 'This time slot is already booked.' })

  const updated = await Booking.findOneAndUpdate(
    { id: booking.id, status: { $in: editable }, date: booking.date, time: booking.time },
    { $set: changes },
    { new: true, runValidators: true }
  )

  if (!updated) return res.status(409).json({ error: 'This booking was changed. Please try again.' })
  res.json(updated)
})

router.use((error, req, res, next) => {
  if (error.code === 11000) return res.status(409).json({ error: 'This time slot is already booked.' })
  if (error.name === 'ValidationError') return res.status(400).json({ error: 'Invalid booking data.' })
  res.status(500).json({ error: 'Unable to access booking data.' })
})

module.exports = router
