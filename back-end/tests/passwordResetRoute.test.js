const chai = require("chai")
const chaiHttp = require("chai-http")
const server = require("../app")
const passwordResetService = require("../services/passwordResetService")

chai.use(chaiHttp)
const { expect } = chai

describe("POST /api/forgot-password", () => {
  const realRequest = passwordResetService.requestPasswordReset
  const realLog = console.log
  let logged

  beforeEach(() => {
    logged = []
    console.log = (...args) => logged.push(args.join(" "))
  })

  afterEach(() => {
    passwordResetService.requestPasswordReset = realRequest
    console.log = realLog
  })

  it("prints the reset link in the terminal for an account that exists", async () => {
    passwordResetService.requestPasswordReset = async () => ({ token: "abc123", firstName: "Ana" })

    const res = await chai.request(server).post("/api/forgot-password").send({ email: "ana@example.com" })

    expect(res).to.have.status(200)
    expect(logged.join("\n")).to.include("/reset-password?token=abc123")
  })

  it("gives the same answer when no account has that email", async () => {
    passwordResetService.requestPasswordReset = async () => ({ token: "abc123", firstName: "Ana" })
    const found = await chai.request(server).post("/api/forgot-password").send({ email: "ana@example.com" })

    passwordResetService.requestPasswordReset = async () => null
    const missing = await chai.request(server).post("/api/forgot-password").send({ email: "nobody@example.com" })

    expect(missing).to.have.status(200)
    expect(missing.body).to.deep.equal(found.body)
    expect(logged.join("\n")).to.not.include("nobody@example.com")
  })

  it("never sends the reset token back in the response", async () => {
    passwordResetService.requestPasswordReset = async () => ({ token: "abc123", firstName: "Ana" })

    const res = await chai.request(server).post("/api/forgot-password").send({ email: "ana@example.com" })

    expect(JSON.stringify(res.body)).to.not.include("abc123")
  })

  it("returns 400 when the email is missing", async () => {
    const res = await chai.request(server).post("/api/forgot-password").send({})

    expect(res).to.have.status(400)
    expect(res.body).to.have.property("error", "Email is required")
  })

  it("returns 400 when the email is not valid", async () => {
    const res = await chai.request(server).post("/api/forgot-password").send({ email: "not-an-email" })

    expect(res).to.have.status(400)
    expect(res.body).to.have.property("error", "Enter a valid email address")
  })

  it("returns 502 when the database cannot be reached", async () => {
    passwordResetService.requestPasswordReset = async () => {
      throw new Error("Atlas is down")
    }
    const realError = console.error
    console.error = () => {}

    const res = await chai.request(server).post("/api/forgot-password").send({ email: "ana@example.com" })

    console.error = realError
    expect(res).to.have.status(502)
  })
})

describe("POST /api/reset-password", () => {
  const realReset = passwordResetService.resetPassword

  afterEach(() => {
    passwordResetService.resetPassword = realReset
  })

  const validBody = { token: "abc123", password: "newpassword1", confirmPassword: "newpassword1" }

  it("resets the password with a good token", async () => {
    let received = null
    passwordResetService.resetPassword = async (token, password) => {
      received = { token, password }
      return { ok: true }
    }

    const res = await chai.request(server).post("/api/reset-password").send(validBody)

    expect(res).to.have.status(200)
    expect(res.body.message).to.include("You can log in now")
    expect(received).to.deep.equal({ token: "abc123", password: "newpassword1" })
  })

  it("returns 400 when the link is invalid or expired", async () => {
    passwordResetService.resetPassword = async () => ({
      error: "This reset link is invalid or has expired. Ask for a new one.",
    })

    const res = await chai.request(server).post("/api/reset-password").send(validBody)

    expect(res).to.have.status(400)
    expect(res.body.error).to.include("invalid or has expired")
  })

  it("returns 400 when the new password is too short", async () => {
    const res = await chai
      .request(server)
      .post("/api/reset-password")
      .send({ token: "abc123", password: "short", confirmPassword: "short" })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal("Password must be at least 8 characters")
  })

  it("returns 400 when the passwords do not match", async () => {
    const res = await chai
      .request(server)
      .post("/api/reset-password")
      .send({ token: "abc123", password: "newpassword1", confirmPassword: "different1" })

    expect(res).to.have.status(400)
    expect(res.body.error).to.equal("Passwords do not match")
  })

  it("returns 400 when the token is missing", async () => {
    const res = await chai
      .request(server)
      .post("/api/reset-password")
      .send({ password: "newpassword1", confirmPassword: "newpassword1" })

    expect(res).to.have.status(400)
    expect(res.body.error).to.include("invalid or has expired")
  })
})
