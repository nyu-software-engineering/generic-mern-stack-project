import { expect } from "chai"
import { mock } from "node:test"
import { request } from "chai-http"
import app from "../app.js"
import Service from "../Service.js"

describe("GET /api/services/:id/reviews", () => {
    let findService

    before(() => {
        const listings = [
            {
                id: 1,
                reviews: [{
                    _id: "review-1",
                    authorId: "1",
                    rating: 5,
                    text: "Great service.",
                    createdAt: "2026-12-11T00:00:00.000Z"
                }]
            },
            {id: 2}
        ]

        findService = mock.method(Service, "findOne", ({id}) => ({
            lean: async () => listings.find(listing => listing.id === id) ?? null
        }))
    })

    after(() => {
        findService.mock.restore()
    })
    
    it("returns reviews for the requested listing", async () => {
        const response = await request.execute(app).get("/api/services/1/reviews")

        expect(response.status).to.equal(200)
        expect(response.body).to.deep.equal([{
            id: "review-1",
            rating: 5,
            text: "Great service.",
            createdAt: "2026-12-11T00:00:00.000Z"
        }])
    })

    it("returns an empty list when the listing has no reviews", async () => {
        const response = await request.execute(app).get("/api/services/2/reviews")

        expect(response.status).to.equal(200)
        expect(response.body).to.deep.equal([])
    })

    it("returns 404 when the listing does not exist", async () => {
        const response = await request.execute(app).get("/api/services/999/reviews")

        expect(response.status).to.equal(404)
    })

    it("returns 400 when the service ID is invalid", async () => {
        const response = await request.execute(app).get("/api/services/bad/reviews")

        expect(response.status).to.equal(400)
    })
})