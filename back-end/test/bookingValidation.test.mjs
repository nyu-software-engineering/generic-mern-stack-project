import { expect } from 'chai'
import { request } from 'chai-http'
import express from 'express'
import bookingRoutes from '../bookingRoutes.js'
import Booking from '../models/Booking.js'
import Service from '../Service.js'

const app = express()
app.use(express.json())
app.use('/api/bookings', bookingRoutes)

const api = '/api/bookings'
const validBooking = {
  serviceId: '2',
  date: '2027-02-02',
  time: '16:00',
  notes: 'Test booking'
}

describe('Booking API validation', function () {
  let originalFindService

  beforeEach(() => {
    originalFindService = Service.findOne
    Service.findOne = async () => {
      throw new Error('Unexpected database access')
    }
  })

  afterEach(() => {
    Service.findOne = originalFindService
  })

  it('rejects a missing service ID', async () => {
    const response = await request.execute(app).post(api).send({
      date: validBooking.date,
      time: validBooking.time
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid service ID', async () => {
    const response = await request.execute(app).post(api).send({
      ...validBooking,
      serviceId: '-1'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid calendar date', async () => {
    const response = await request.execute(app).post(api).send({
      ...validBooking,
      date: '2027-02-30'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid time', async () => {
    const response = await request.execute(app).post(api).send({
      ...validBooking,
      time: '25:00'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects non-string booking notes', async () => {
    const response = await request.execute(app).post(api).send({
      ...validBooking,
      notes: 123
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an availability request without a date', async () => {
    const response = await request.execute(app).get(`${api}/availability`).query({
      serviceId: validBooking.serviceId
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an availability request with an invalid date', async () => {
    const response = await request.execute(app).get(`${api}/availability`).query({
      serviceId: validBooking.serviceId,
      date: '2027-13-01'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid provider weekday', async () => {
    Service.findOne = async () => ({ id: 2, status: 'Active' })
    const response = await request.execute(app).patch(`${api}/services/2/availability`).send({
      days: ['InvalidDay'],
      startTime: '16:00',
      endTime: '19:00'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an availability end time before the start time', async () => {
    Service.findOne = async () => ({ id: 2, status: 'Active' })
    const response = await request.execute(app).patch(`${api}/services/2/availability`).send({
      days: ['Tuesday'],
      startTime: '19:00',
      endTime: '16:00'
    })
    expect(response.status).to.equal(400)
  })

  it('rejects an invalid booking status in the model', () => {
    const booking = new Booking({
      ...validBooking,
      status: 'invalid'
    })
    const error = booking.validateSync()
    expect(error.errors.status).to.exist
  })

  it('accepts valid booking data in the model', () => {
    const booking = new Booking(validBooking)
    expect(booking.validateSync()).to.equal(undefined)
  })
})
