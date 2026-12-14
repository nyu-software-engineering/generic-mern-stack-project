import { expect } from "chai"
import request from "supertest"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"
import { randomBytes } from "node:crypto"
import app from "../app.js"
import User from "../models/User.js"
import Chat from "../models/Chat.js"
import Message from "../models/Message.js"

describe("Chat routes", function () {
    let testUser
    let otherUser
    let outsideUser
    let testChat
    let outsideChat
    let token
    let outsideToken

    const originalSecret = process.env.JWT_SECRET
    const testSecret = randomBytes(32).toString("hex")
    const testEmails = [
        "chat-api-test-1@example.com",
        "chat-api-test-2@example.com",
        "chat-api-test-3@example.com"
    ]

    before(async () => {
        process.env.JWT_SECRET = testSecret
        await mongoose.connect(process.env.MONGODB_URI, {
            dbName: "hobbyhub_test"
        })
        await User.deleteMany({
            email: { $in: testEmails }
        })
        testUser = await User.create({
            name: "Chat User One",
            username: "chat-api-test-one",
            email: testEmails[0],
            passwordHash: "test-password-hash"
        })
        otherUser = await User.create({
            name: "Chat User Two",
            username: "chat-api-test-two",
            email: testEmails[1],
            passwordHash: "test-password-hash"
        })
        outsideUser = await User.create({
            name: "Chat User Three",
            username: "chat-api-test-three",
            email: testEmails[2],
            passwordHash: "test-password-hash"
        })
        testChat = await Chat.create({
            participants: [testUser._id, otherUser._id]
        })
        outsideChat = await Chat.create({
            participants: [otherUser._id, outsideUser._id]
        })
        token = jwt.sign(
            { userId: testUser._id.toString() },
            testSecret,
            { algorithm: "HS256", expiresIn: "1h" }
        )
        outsideToken = jwt.sign(
            { userId: outsideUser._id.toString() },
            testSecret,
            { algorithm: "HS256", expiresIn: "1h" }
        )
    })

    beforeEach(async () => {
        await Message.deleteMany({ chat: testChat._id })
        await Message.create({
            chat: testChat._id,
            sender: otherUser._id,
            text: "Hello!"
        })
    })

    after(async () => {
        if (testChat && outsideChat) {
            await Message.deleteMany({
                chat: { $in: [testChat._id, outsideChat._id] }
            })
            await Chat.deleteMany({
                _id: { $in: [testChat._id, outsideChat._id] }
            })
        }

        await User.deleteMany({
            email: { $in: testEmails }
        })
        await mongoose.disconnect()
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET
        } else {
            process.env.JWT_SECRET = originalSecret
        }
    })

    it("returns only the logged-in user's conversations", async () => {
        const response = await request(app)
            .get("/api/chats")
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(200)
        expect(response.body).to.be.an("array")
        expect(response.body.length).to.equal(1)
        expect(response.body[0].name).to.equal("Chat User Two")
        expect(response.body[0].username).to.equal("chat-api-test-two")
    })

    it("requires authentication to retrieve chats", async () => {
        const response = await request(app).get("/api/chats")
        expect(response.status).to.equal(401)
    })

    it("returns an existing conversation", async () => {
        const response = await request(app)
            .get(`/api/chats/${testChat._id}`)
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(200)
        expect(response.body.id).to.equal(testChat._id.toString())
        expect(response.body.name).to.equal("Chat User Two")
        expect(response.body.messages).to.have.lengthOf(1)
    })

    it("returns messages for a conversation", async () => {
        const response = await request(app)
            .get(`/api/chats/${testChat._id}/messages`)
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(200)
        expect(response.body).to.be.an("array")
        expect(response.body.length).to.equal(1)
        expect(response.body[0].text).to.equal("Hello!")
        expect(response.body[0].sentByMe).to.equal(false)
    })

    it("returns an empty message list for a new conversation", async () => {
        const response = await request(app)
            .get(`/api/chats/${outsideChat._id}/messages`)
            .set("Authorization", `Bearer ${outsideToken}`)
        expect(response.status).to.equal(200)
        expect(response.body).to.deep.equal([])
    })

    it("returns 404 for an invalid chat ID", async () => {
        const response = await request(app)
            .get("/api/chats/999")
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(404)
        expect(response.body.error).to.equal("Chat not found")
    })

    it("prevents users from reading other people's chats", async () => {
        const response = await request(app)
            .get(`/api/chats/${outsideChat._id}`)
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(404)
    })

    it("prevents users from reading other people's messages", async () => {
        const response = await request(app)
            .get(`/api/chats/${outsideChat._id}/messages`)
            .set("Authorization", `Bearer ${token}`)
        expect(response.status).to.equal(404)
    })

    it("saves new messages in MongoDB", async () => {
        const response = await request(app)
            .post(`/api/chats/${testChat._id}/messages`)
            .set("Authorization", `Bearer ${token}`)
            .send({ text: "  See you there!  " })
        expect(response.status).to.equal(201)
        expect(response.body.text).to.equal("See you there!")
        expect(response.body.sentByMe).to.equal(true)
        const savedMessages = await Message.find({
            chat: testChat._id
        })

        expect(savedMessages.length).to.equal(2)
        const savedMessage = savedMessages.find(
            message => message.text === "See you there!"
        )

        expect(savedMessage).to.exist
        expect(savedMessage.sender.toString()).to.equal(
            testUser._id.toString()
        )
    })

    it("rejects an empty message", async () => {
        const response = await request(app)
            .post(`/api/chats/${testChat._id}/messages`)
            .set("Authorization", `Bearer ${token}`)
            .send({ text: "   " })
        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal(
            "Message text is required"
        )

        const count = await Message.countDocuments({
            chat: testChat._id
        })
        expect(count).to.equal(1)
    })

    it("rejects non-string message text", async () => {
        const response = await request(app)
            .post(`/api/chats/${testChat._id}/messages`)
            .set("Authorization", `Bearer ${token}`)
            .send({ text: 123 })
        expect(response.status).to.equal(400)
    })

    it("prevents sending messages to another user's chat", async () => {
        const response = await request(app)
            .post(`/api/chats/${outsideChat._id}/messages`)
            .set("Authorization", `Bearer ${token}`)
            .send({ text: "Hello" })
        expect(response.status).to.equal(404)
    })

    it("requires authentication to send messages", async () => {
        const response = await request(app)
            .post(`/api/chats/${testChat._id}/messages`)
            .send({ text: "Hello" })
        expect(response.status).to.equal(401)
    })
})
