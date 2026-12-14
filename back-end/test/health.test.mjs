import { expect } from "chai"
import { request } from "chai-http"
import app from "../app.js"

// the tests never connect to MongoDB, so the health check sees a disconnected database
describe("GET /api/health", () => {
    it("reports unavailable when the database is not connected", async () => {
        const response = await request.execute(app).get("/api/health")

        expect(response.status).to.equal(503)
        expect(response.body).to.deep.equal({ status: "unavailable", database: "disconnected" })
    })
})
