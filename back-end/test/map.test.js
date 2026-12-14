import { expect } from "chai"
import request from "supertest"
import app from "../app.js"
import mongoose from "mongoose"
import Event from "../models/Event.js"

describe("Map API", () => {
  before(async () => {
    await mongoose.connect(process.env.MONGODB_URI, { dbName: "map_test" })
    await Event.create({
      id: 1,
      hobbyId: 1,
      hobby: "Bouldering",
      title: "Test Climbing Event",
      host: "Test Host",
      day: "Today",
      time: "Today 6:00 PM",
      location: "Brooklyn Boulders",
      going: 5,
      capacity: 20,
      description: "Test event for the Map"
    })
  })

  after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })

  it("should return all events", async () => {
    const res = await request(app).get("/api/events")

    expect(res.status).to.equal(200)
    expect(res.body).to.be.an("array")
    expect(res.body).to.have.length.greaterThan(0)
  })

  it("should return events with map information", async () => {
    const res = await request(app).get("/api/events")

    res.body.forEach((event) => {
      expect(event).to.have.property("id")
      expect(event).to.have.property("title")
      expect(event).to.have.property("location")
      expect(event).to.have.property("time")
      expect(event).to.have.property("hobby")
    })
  })
})