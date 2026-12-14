import {expect} from "chai"
import request from "supertest"
import mongoose from "mongoose"
import app from "../app.js"
import User from "../models/User.js"
import formatProfile from "../utils/formatProfile.js"

describe("Profile routes", () => {
    const testUser = {
        name: "Profile Test",
        username: "profile-test-user",
        email: "profile-read-test@example.com",
        passwordHash: "test-password-hash",
        picture: "/uploads/test-picture.png",
        privacy: "public"
    }
    before(async () => {
        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "hobbyhub_test"
        })
        await User.deleteMany({ email: testUser.email })
        await User.create(testUser)
    })
    after(async () => {
        await User.deleteMany({ email: testUser.email })
        await mongoose.disconnect()
    })
    it("GET /api/profile requires authentication", async () => {
        const response = await request(app).get("/api/profile")
        expect(response.status).to.equal(401)
        expect(response.body.error).to.equal("Authorization token required")
    })
    it("GET /api/profiles/:username retrieves a profile from MongoDB", async() => {
        const response = await request (app)
            .get("/api/profiles/profile-test-user")
        expect(response.status).to.equal(200)
        expect(response.body.name.first).to.equal("Profile")
        expect(response.body.name.last).to.equal("Test")
        expect(response.body.login.username).to.equal("profile-test-user")
        expect(response.body.picture.large).to.equal("/uploads/test-picture.png")
        expect(response.body.hobbies).to.be.an("array")
    })
    it("does not expose account credentials", async() => {
        const response = await request(app)
            .get("/api/profiles/profile-test-user")
        expect(response.status).to.equal(200)
        expect(response.body).to.not.have.property("passwordHash")
        expect(response.body).to.not.have.property("email")
    })
    it("returns 404 for unknown users", async() => {
        const response = await request(app)
            .get("/api/profiles/unknown-profile-user")
        expect(response.status).to.equal(404)
        expect(response.body.error).to.equal("Profile not found")
    })
    it("does not expose private profiles", async() => {
        await User.updateOne(
            { email: testUser.email },
            { privacy: "private" }
        )
        const response = await request(app)
            .get("/api/profiles/profile-test-user")
        expect(response.status).to.equal(404)
    })
    it("formats populated hobby names for the frontend", () => {
        const user = {
            _id: new mongoose.Types.ObjectId(),
            name: "Profile Test",
            username: "profile-test-user",
            picture: "",
            hobbies: [{ name: "Photography" }],
            privacy: "public"
        }
        const result = formatProfile(user)
        expect(result.hobbies).to.deep.equal(["Photography"])
    })
})