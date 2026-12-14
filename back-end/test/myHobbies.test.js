import { expect } from "chai"
import request from "supertest"
import app from "../app.js"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import User from "../models/User.js"
import Hobby from "../models/Hobby.js"
import Event from "../models/Event.js"

describe("My Hobbies API", () => {
  let token

  before(async () => {
    process.env.JWT_SECRET = "test-only-jwt-secret"

    await mongoose.connect(process.env.MONGODB_URI, { dbName: "my_hobbies_test" })
      const user = await User.create({
      username: "myhobbies-test",
      name: "Test User",
      email: "myhobbies@test.com",
      passwordHash: "test-hash"
    })

    token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET
    )

    const hobby = await Hobby.create({
      id: 1, name: "Painting", category: "Arts", members: 1
    })

    const joinedEvent = await Event.create({
      id: 1, hobbyId: 1, hobby: "Painting",
      title: "Workshop", host: "Test Host",
      day: "Sat", time: "2:00 PM", location: "Brooklyn",
      going: 1, capacity: 20
    })

    const hostedEvent = await Event.create({
      id: 3, hobbyId: 1, hobby: "Painting",
      title: "Painting Meetup", host: "Test User",
      day: "Sun", time: "3:00 PM", location: "Manhattan",
      going: 0, capacity: 15
    })

    user.hobbies.push(hobby._id)
    user.joinedEvents.push(joinedEvent._id)
    user.hostedEvents.push(hostedEvent._id)
    await user.save()
  })

  after(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
      
  it("GET /api/my-hobbies returns joined hobbies and events", async () => {
    const res = await request(app)
    .get("/api/my-hobbies")
    .set("Authorization", `Bearer ${token}`)

    expect(res.status).to.equal(200)
    expect(res.body).to.have.property("joinedHobbies")
    expect(res.body).to.have.property("upcomingEvents")
    expect(res.body).to.have.property("hosting")

    expect(res.body.joinedHobbies).to.be.an("array")
    expect(res.body.upcomingEvents).to.be.an("array")
    expect(res.body.hosting).to.be.an("array")
  })

  //Leave a joined hobby
  it("POST /api/my-hobbies/:id/leave removes a joined hobby", async () => {
    const res = await request(app)
    .post("/api/my-hobbies/1/leave")
    .set("Authorization", `Bearer ${token}`)

    expect(res.status).to.equal(200)
    expect(res.body).to.deep.equal({
      hobbyId: 1,
      left: true
    })

    const updated = await request(app)
    .get("/api/my-hobbies")
    .set("Authorization", `Bearer ${token}`)

    expect(updated.body.joinedHobbies.some(hobby => hobby.id === 1))
      .to.equal(false)
  })

  // Test leaving an upcoming event
  it("POST /api/my-events/:id/leave removes an upcoming event", async () => {
    const res = await request(app)
    .post("/api/my-events/1/leave")
    .set("Authorization", `Bearer ${token}`)

    expect(res.status).to.equal(200)
    expect(res.body).to.deep.equal({
      eventId: 1,
      left: true
    })

    const updated = await request(app)
    .get("/api/my-hobbies")
    .set("Authorization", `Bearer ${token}`)

    expect(updated.body.upcomingEvents.some(event => event.id === 1))
      .to.equal(false)
  })

  // Test editing a hosted event
  it("POST /api/my-events/:id/edit updates a hosted event", async () => {
    const res = await request(app)
    .post("/api/my-events/3/edit")
    .set("Authorization", `Bearer ${token}`)
    .send({
        title: "Updated Climbing Meetup",
        day: "Sun",
        time: "4:00 PM",
        location: "Brooklyn Boulders"
    })

    expect(res.status).to.equal(200)
    expect(res.body.title).to.equal("Updated Climbing Meetup")
    expect(res.body.location).to.equal("Brooklyn Boulders")

    const updated = await request(app)
    .get("/api/my-hobbies")
    .set("Authorization", `Bearer ${token}`)

    expect(updated.body.hosting[0].title)
      .to.equal("Updated Climbing Meetup")
  })

  // Test deleting a hosted event
  it("POST /api/my-events/:id/delete removes a hosted event", async () => {
    const res = await request(app)
    .post("/api/my-events/3/delete")
    .set("Authorization", `Bearer ${token}`)

    expect(res.status).to.equal(200)
    expect(res.body).to.deep.equal({
      eventId: 3,
      deleted: true
    })

    const updated = await request(app)
    .get("/api/my-hobbies")
    .set("Authorization", `Bearer ${token}`)

    expect(updated.body.hosting).to.be.an("array").that.is.empty
  })


})
