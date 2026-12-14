import { expect } from "chai"
import request from "supertest"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import app from "../app.js"
import User from "../models/User.js"

describe("Profile hobby routes", function () {
    let testUser
    let token
    const originalSecret = process.env.JWT_SECRET
    const testSecret = "profile-hobby-test-only-secret"
    const testEmail = "profile-hobby-test@example.com"

    before(async () => {
        process.env.JWT_SECRET = testSecret
        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "hobbyhub_test"
        })
        await User.deleteMany({ email: testEmail })
        testUser = await User.create({
            name: "Hobby Test",
            username: "profile-hobby-test",
            email: testEmail,
            passwordHash: "test-password-hash",
            profileHobbies: []
        })
        token = jwt.sign(
            { userId: testUser._id.toString() },
            testSecret,
            { algorithm: "HS256", expiresIn: "1h" }
        )
    })

    beforeEach(async () => {
        await User.updateOne(
            { _id: testUser._id },
            { $set: { profileHobbies: [], hobbies: [] } }
        )
    })

    after(async () => {
        await User.deleteMany({ email: testEmail })
        await mongoose.disconnect()
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET
        } else {
            process.env.JWT_SECRET = originalSecret
        }
    })

    it("adds a hobby and saves it in MongoDB", async () => {
        const response = await request(app)
            .post("/api/profile/hobbies")
            .set("Authorization", `Bearer ${token}`)
            .send({ hobby: "Photography" })
        expect(response.status).to.equal(201)
        expect(response.body.hobbies).to.include("Photography")
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.profileHobbies).to.include("Photography")
    })

    it("rejects an empty hobby", async () => {
        const response = await request(app)
            .post("/api/profile/hobbies")
            .set("Authorization", `Bearer ${token}`)
            .send({ hobby: "" })
        expect(response.status).to.equal(400)
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.profileHobbies).to.be.empty
    })

    it("rejects duplicate hobbies", async () => {
        await request(app)
            .post("/api/profile/hobbies")
            .set("Authorization", `Bearer ${token}`)
            .send({ hobby: "Photography" })
        const response = await request(app)
            .post("/api/profile/hobbies")
            .set("Authorization", `Bearer ${token}`)
            .send({ hobby: "Photography" })
        expect(response.status).to.equal(409)
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.profileHobbies).to.deep.equal(["Photography"])
    })

    it("removes an existing hobby from MongoDB", async () => {
        await request(app)
            .post("/api/profile/hobbies")
            .set("Authorization", `Bearer ${token}`)
            .send({ hobby: "Photography" })
        const response = await request(app)
            .delete("/api/profile/hobbies/Photography")
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(200)
        expect(response.body.hobbies).to.not.include("Photography")
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.profileHobbies).to.not.include("Photography")
    })

    it("returns 404 for an unknown hobby", async () => {
        const response = await request(app)
            .delete("/api/profile/hobbies/UnknownHobby")
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(404)
    })

    it("requires authentication", async () => {
        const response = await request(app)
            .post("/api/profile/hobbies")
            .send({ hobby: "Photography" })
        expect(response.status).to.equal(401)
    })

    it("returns saved hobbies through the Profile GET route", async () => {
        await request(app)
            .post("/api/profile/hobbies")
            .set("Authorization", `Bearer ${token}`)
            .send({ hobby: "Photography" })
        const response = await request(app)
            .get("/api/profile")
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(200)
        expect(response.body.hobbies).to.include("Photography")
    })
})