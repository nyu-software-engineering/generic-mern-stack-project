import { expect } from "chai"
import { request } from "chai-http"
import { mock } from "node:test"
import { mockServices } from "./helpers/mockServices.mjs"
import app from "../app.js"
import Service from "../Service.js"

describe("error responses", () => {
    let restoreServices

    before(() => {
        restoreServices = mockServices()
    })

    after(() => {
        restoreServices?.()
    })

    // makes the next database read fail, the way it would if MongoDB were unreachable
    function failNextDatabaseRead() {
        const consoleError = mock.method(console, "error", () => {})
        const find = mock.method(Service, "find", () => ({
            lean: async () => { throw new Error("connection to cluster lost") }
        }))
        return () => {
            find.mock.restore()
            consoleError.mock.restore()
        }
    }

    it("returns a JSON 500 without internal details when the database fails", async () => {
        const restore = failNextDatabaseRead()
        try {
            const response = await request.execute(app).get("/api/services")

            expect(response.status).to.equal(500)
            expect(response.headers["content-type"]).to.include("application/json")
            expect(response.body.error).to.be.a("string")
            expect(JSON.stringify(response.body)).to.not.include("cluster")
        } finally {
            restore()
        }
    })

    it("keeps working after a database error", async () => {
        failNextDatabaseRead()()
        const response = await request.execute(app).get("/api/services")

        expect(response.status).to.equal(200)
    })

    it("returns a JSON 404 for an unknown API route", async () => {
        const response = await request.execute(app).get("/api/no-such-route")

        expect(response.status).to.equal(404)
        expect(response.body).to.deep.equal({ error: "Not found" })
    })

    it("returns a JSON 400 for a malformed JSON body", async () => {
        const response = await request.execute(app).post("/api/services")
            .set("Content-Type", "application/json")
            .send('{"title": ')

        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal("Request body is not valid JSON")
    })

    it("returns a JSON 400 when more than one photo is uploaded", async () => {
        const response = await request.execute(app).post("/api/services")
            .field("title", "Portraits")
            .attach("photos", Buffer.from("a"), "one.jpg")
            .attach("photos", Buffer.from("b"), "two.jpg")

        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal("Could not upload the photo")
    })

    it("returns a JSON 400 when the uploaded file is not a photo", async () => {
        const response = await request.execute(app).post("/api/services")
            .field("title", "Portraits")
            .attach("photos", Buffer.from("<script>alert(1)</script>"), { filename: "sample.html", contentType: "text/html" })

        expect(response.status).to.equal(400)
        expect(response.body.error).to.equal("Could not upload the photo")
    })
})
