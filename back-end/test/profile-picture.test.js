import { expect } from "chai"
import request from "supertest"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import { unlinkSync, existsSync } from "node:fs"
import path from "node:path"
import app from "../app.js"
import User from "../models/User.js"

describe("Profile picture router", function () {
    let testUser
    let token
    const uploadedFiles = []
    const originalSecret = process.env.JWT_SECRET
    const testSecret = "profile-picture-test-only-secret"
    const testEmail = "profile-picture-test@example.com"

    before(async () => {
        process.env.JWT_SECRET = testSecret
        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "hobbyhub_test"
        })
        await User.deleteMany({ email: testEmail })
        testUser = await User.create({
            name: "Picture Test",
            username: "profile-picture-test",
            email: testEmail,
            passwordHash: "test-password-hash",
            picture: ""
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
            { $set: { picture: "" } }
        )
    })

    afterEach(() => {
        uploadedFiles.forEach(filename => {
            const filePath = path.join("uploads", filename)
            if (existsSync(filePath)) {
                unlinkSync(filePath)
            }
        })
        uploadedFiles.length = 0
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

    it("uploads a picture and saves its path in MongoDB", async () => {
        const image = Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Xj8AAAAASUVORK5CYII=",
            "base64"
        )
        const response = await request(app)
            .post("/api/profile/picture")
            .set("Authorization", `Bearer ${token}`)
            .attach("picture", image, "profile.png")
        if (response.body.picture?.large) {
            uploadedFiles.push(
                path.basename(response.body.picture.large)
            )
        }
        expect(response.status).to.equal(200)
        expect(response.body.picture.large).to.include("/uploads/")
        const savedUser = await User.findById(testUser._id)
        expect(savedUser.picture).to.equal(
            response.body.picture.large
        )
        const imageResponse = await request(app)
            .get(response.body.picture.large)
        expect(imageResponse.status).to.equal(200)
    })

    it("rejects a request without a picture", async () => {
        const response = await request(app)
            .post("/api/profile/picture")
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal(
            "Profile picture is required"
        )
    })

    it("rejects a non-image file", async () => {
        const response = await request(app)
            .post("/api/profile/picture")
            .set("Authorization", `Bearer ${token}`)
            .attach("picture", Buffer.from("test"), "notes.txt")
        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal(
            "Profile picture is required"
        )
    })

    it("rejects images larger than 2 MB", async () => {
        const largeImage = Buffer.alloc(2 * 1024 * 1024 + 1)
        const response = await request(app)
            .post("/api/profile/picture")
            .set("Authorization", `Bearer ${token}`)
            .attach("picture", largeImage, "large.png")
        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal(
            "Invalid image upload"
        )
    })

    it("requires authentication", async () => {
        const response = await request(app)
            .post("/api/profile/picture")
        expect(response.status).to.equal(401)
    })
})