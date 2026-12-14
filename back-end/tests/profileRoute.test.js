const chai = require("chai")
const chaiHttp = require("chai-http")
const jwt = require("jsonwebtoken")
const server = require("../app")
const profileService = require("../services/profileService")

chai.use(chaiHttp)
const { expect } = chai

describe("PATCH /api/me", () => {
  const realUpdate = profileService.updateProfile
  let token
  let received

  before(() => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret"
    // logged in as member 1
    token = jwt.sign({ id: 1, email: "ana@example.com" }, process.env.JWT_SECRET)
  })

  beforeEach(() => {
    received = null
    profileService.updateProfile = async (memberId, changes) => {
      received = { memberId, changes }
      return { id: 1, firstName: changes.firstName || "Ana", lastName: "Lopez", email: "ana@example.com", householdIds: [1], venmoHandle: "", zelleHandle: "" }
    }
  })

  afterEach(() => {
    profileService.updateProfile = realUpdate
  })

  const patch = (body, withToken = true) => {
    const request = chai.request(server).patch("/api/me")
    if (withToken) request.set("Authorization", `Bearer ${token}`)
    return request.send(body)
  }

  it("saves the changes for the logged-in user and returns them", async () => {
    const res = await patch({ firstName: "Anna" })

    expect(res).to.have.status(200)
    expect(res.body.user.firstName).to.equal("Anna")
    expect(received.memberId).to.equal(1)
  })

  it("returns 401 and saves nothing when nobody is logged in", async () => {
    const res = await patch({ firstName: "Anna" }, false)

    expect(res).to.have.status(401)
    expect(received).to.equal(null)
  })

  it("returns 400 when there is nothing to update", async () => {
    const res = await patch({})

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal("Nothing to update")
  })

  it("returns 400 when the first name is empty", async () => {
    const res = await patch({ firstName: "   " })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal("First name can't be empty")
    expect(received).to.equal(null)
  })

  it("returns 400 when the first name is too long", async () => {
    const res = await patch({ firstName: "a".repeat(51) })

    expect(res).to.have.status(400)
    expect(res.body.error).to.include("50 characters or less")
  })

  it("returns 400 for a Venmo username with spaces or symbols", async () => {
    const res = await patch({ venmoHandle: "ana lopez!" })

    expect(res).to.have.status(400)
    expect(res.body.error).to.include("Venmo username")
  })

  it("accepts a Venmo username with or without the @", async () => {
    expect(await patch({ venmoHandle: "@ana-lopez" })).to.have.status(200)
    expect(await patch({ venmoHandle: "ana_lopez" })).to.have.status(200)
  })

  it("accepts a Zelle email or phone number and rejects anything else", async () => {
    expect(await patch({ zelleHandle: "ana@example.com" })).to.have.status(200)
    expect(await patch({ zelleHandle: "(917) 555-0123" })).to.have.status(200)

    const res = await patch({ zelleHandle: "not a contact" })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal("Zelle must be an email address or a phone number")
  })

  it("lets the user clear a payment handle", async () => {
    const res = await patch({ venmoHandle: "", zelleHandle: "" })

    expect(res).to.have.status(200)
    expect(received.changes).to.include({ venmoHandle: "", zelleHandle: "" })
  })

  it("returns 404 when the account no longer exists", async () => {
    profileService.updateProfile = async () => null

    const res = await patch({ firstName: "Anna" })

    expect(res).to.have.status(404)
  })
})
