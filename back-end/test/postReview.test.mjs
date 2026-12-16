import { expect } from "chai"
import { request } from "chai-http"
import { mock } from "node:test"
import jwt from "jsonwebtoken"
import app from "../app.js"
import Service from "../Service.js"

describe("POST /api/services/:id/reviews", () => {
    const reviewerId = "507f1f77bcf86cd799439011"
    let cookie
    let previousSecret

    before(() => {
        previousSecret = process.env.JWT_SECRET
        process.env.JWT_SECRET = "campusmart-review-test-secret"

        const token = jwt.sign(
            { email: "reviewer@nyu.edu" },
            process.env.JWT_SECRET,
            { subject: reviewerId, expiresIn: 60 }
        )
        cookie = `campusmart_session=${token}`
    })

    after(() => {
        if (previousSecret === undefined) {
            delete process.env.JWT_SECRET
        } else {
            process.env.JWT_SECRET = previousSecret
        }
    })

    it("saves the review and updates the listing summary", async () => {
        const service = new Service({
            id: 1,
            reviews: [
                { rating: 5, text: "Great service." },
                { rating: 4, text: "Helpful and friendly." }
            ]
        })

        const findService = mock.method(Service, "findOne", async () => service)
        const saveService = mock.method(service, "save", async () => service)

        try {
            const response = await request.execute(app)
                .post("/api/services/1/reviews")
                .set("Cookie", cookie)
                .send({ rating: 3, text: "Good overall." })

            expect(response.status).to.equal(201)
            expect(response.body).to.deep.equal({ rating: 4, numReviews: 3 })
            expect(service.reviews[2].text).to.equal("Good overall.")
            expect(saveService.mock.callCount()).to.equal(1)
        } finally {
            findService.mock.restore()
            saveService.mock.restore()
        }
    })

    it("rejects a rating outside 1 to 5", async () => {
        const response = await request.execute(app)
            .post("/api/services/1/reviews")
            .set("Cookie", cookie)
            .send({ rating: 6, text: "Good overall." })

        expect(response.status).to.equal(400)
    })

    it("rejects a second review from the same user", async () => {
        const service = new Service({
            id: 1,
            reviews: [{ authorId: reviewerId, rating: 5, text: "Great service." }]
        })

        const findService = mock.method(Service, "findOne", async () => service)
        const saveService = mock.method(service, "save", async () => service)

        try {
            const response = await request.execute(app)
                .post("/api/services/1/reviews")
                .set("Cookie", cookie)
                .send({ rating: 3, text: "My second review." })

            expect(response.status).to.equal(409)
            expect(service.reviews).to.have.lengthOf(1)
            expect(saveService.mock.callCount()).to.equal(0)
        } finally {
            findService.mock.restore()
            saveService.mock.restore()
        }
    })

    it("requires the user to sign in", async () => {
        const response = await request.execute(app)
            .post("/api/services/1/reviews")
            .send({ rating: 3, text: "Good overall." })

        expect(response.status).to.equal(401)
    })
})