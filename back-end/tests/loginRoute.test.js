const chai = require("chai")
const chaiHttp = require("chai-http")
const jwt = require("jsonwebtoken")
const server = require("../app")
const authService = require("../services/authService")

chai.use(chaiHttp)
chai.should()

describe("POST /api/login", () => {
  // the route uses authService.loginUser, so tests swap it for a fake to avoid touching the database
  const originalLoginUser = authService.loginUser

  before(() => {
    process.env.JWT_SECRET = "test-secret"
  })

  afterEach(() => {
    authService.loginUser = originalLoginUser
  })

  it("should return 400 when the email is missing", (done) => {
    chai
      .request(server)
      .post("/api/login")
      .send({ password: "password123" })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property("error", "Email and password are required")
        done()
      })
  })

  it("should return 400 when the password is missing", (done) => {
    chai
      .request(server)
      .post("/api/login")
      .send({ email: "demo@splitlease.com" })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property("error", "Email and password are required")
        done()
      })
  })

  it("should return 400 when the email is not a valid address", (done) => {
    chai
      .request(server)
      .post("/api/login")
      .send({ email: "not-an-email", password: "password123" })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.should.have.property("error", "Enter a valid email address")
        done()
      })
  })

  it("should return the user and a signed JWT when the login is correct", (done) => {
    authService.loginUser = async () => ({
      id: 1,
      firstName: "Demo",
      lastName: "User",
      email: "demo@splitlease.com",
      householdIds: [1],
    })

    chai
      .request(server)
      .post("/api/login")
      .send({ email: "demo@splitlease.com", password: "password123" })
      .end((err, res) => {
        res.should.have.status(200)
        res.body.user.should.have.property("email", "demo@splitlease.com")
        res.body.user.should.not.have.property("passwordHash")

        const payload = jwt.verify(res.body.token, "test-secret")
        payload.id.should.equal(1)
        payload.email.should.equal("demo@splitlease.com")
        done()
      })
  })

  it("should return 401 when the email or password is wrong", (done) => {
    authService.loginUser = async () => null

    chai
      .request(server)
      .post("/api/login")
      .send({ email: "demo@splitlease.com", password: "wrongpass" })
      .end((err, res) => {
        res.should.have.status(401)
        res.body.should.have.property("error", "Incorrect email or password")
        res.body.should.not.have.property("token")
        done()
      })
  })

  it("should return 502 when the database cannot be reached", (done) => {
    authService.loginUser = async () => {
      throw new Error("Atlas is down")
    }

    chai
      .request(server)
      .post("/api/login")
      .send({ email: "demo@splitlease.com", password: "password123" })
      .end((err, res) => {
        res.should.have.status(502)
        done()
      })
  })
})
