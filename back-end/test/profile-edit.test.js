import { expect } from "chai"
import request from "supertest"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import app from "../app.js"
import User from "../models/User.js"

describe("Profile editing routes", function () {
    let testUser
    let otherUser
    let token
    const originalSecret = process.env.JWT_SECRET
    const testSecret = "profile-test-only-secret"
    const testEmail = "profile-update-test@example.com"
    const otherEmail = "other-profile-test@example.com"

    before(async () => {
        process.env.JWT_SECRET = testSecret
        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "hobbyhub_test"
        })
        await User.deleteMany({
            email: { $in: [testEmail, otherEmail] }
        })
        testUser = await User.create({
            name: "Profile Test",
            username: "profile-update-test",
            email: testEmail,
            passwordHash: "test-hash"
        })
        otherUser = await User.create({
            name: "Other Person",
            username: "other-profile-test",
            email: otherEmail,
            passwordHash: "test-hash"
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
            {
                $set: {
                    name: "Profile Test",
                    username: "profile-update-test",
                    privacy: "public",
                    profileHobbies: [],
                    picture: ""
                }
            }
        )
    })

    after(async () => {
        await User.deleteMany({
            email: { $in: [testEmail, otherEmail] }
        })
        await mongoose.disconnect()

        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET
        } else {
            process.env.JWT_SECRET = originalSecret
        }
    })

    it("retrieves the authenticated user's profile", async () => {
        const response = await request(app)
            .get("/api/profile")
            .set("Authorization", `Bearer ${token}`)

        expect(response.status).to.equal(200)
        expect(response.body.login.username).to.equal(
            "profile-update-test"
        )
    })

    it("saves profile edits in MongoDB", async () => {
        const response = await request(app)
            .post("/api/profile/edit")
            .set("Authorization", `Bearer ${token}`)
            .send({
                firstName: "Nina",
                lastName: "Shah",
                username: "nina-shah-test"
            })
        expect(response.status).to.equal(200)
        expect(response.body.name.first).to.equal("Nina")
        expect(response.body.login.username).to.equal("nina-shah-test")
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.name).to.equal("Nina Shah")
        expect(savedUser.username).to.equal("nina-shah-test")
    })

    it("rejects invalid profile edits", async () => {
        const response = await request(app)
            .post("/api/profile/edit")
            .set("Authorization", `Bearer ${token}`)
            .send({
                firstName: "",
                lastName: "Shah",
                username: "nina"
            })
        expect(response.status).to.equal(400)
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.name).to.equal("Profile Test")
    })

    it("saves a privacy change", async () => {
        const response = await request(app)
            .post("/api/profile/privacy")
            .set("Authorization", `Bearer ${token}`)
            .send({ privacy: "private" })
        expect(response.status).to.equal(200)
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.privacy).to.equal("private")
    })

    it("rejects invalid privacy settings", async () => {
        const response = await request(app)
            .post("/api/profile/privacy")
            .set("Authorization", `Bearer ${token}`)
            .send({ privacy: "hidden" })
        expect(response.status).to.equal(400)
    })

    it("requires a JWT", async () => {
        const response = await request(app).get("/api/profile")
        expect(response.status).to.equal(401)
    })

    it("does not change another user's profile", async () => {
        const response = await request(app)
            .post("/api/profile/edit")
            .set("Authorization", `Bearer ${token}`)
            .send({
                firstName: "Nina",
                lastName: "Shah",
                username: "nina-shah-test"
            })
        expect(response.status).to.equal(200)

        const savedOtherUser = await User.findById(otherUser._id)
        expect(savedOtherUser.name).to.equal("Other Person")
        expect(savedOtherUser.username).to.equal("other-profile-test")
    })
})