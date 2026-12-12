const chai = require("chai")
const chaiHttp = require("chai-http")
const jwt = require("jsonwebtoken")
const server = require("../app")
const authService = require("../services/authService")

chai.use(chaiHttp)
chai.should()

// GET /api/me is protected by the requireAuth middleware, so it shows how private routes behave
describe("requireAuth middleware on GET /api/me", () => {
  const originalGetUserById = authService.getUserById
  const tokenFor = (payload, options = {}) => jwt.sign(payload, "test-secret", options)

  before(() => {
    process.env.JWT_SECRET = "test-secret"
  })

  afterEach(() => {
    authService.getUserById = originalGetUserById
  })

  it("should return 401 when there is no token", (done) => {
    chai
      .request(server)
      .get("/api/me")
      .end((err, res) => {
        res.should.have.status(401)
        res.body.should.have.property("error", "Please log in to continue")
        done()
      })
  })

  it("should return 401 when the header is not a Bearer token", (done) => {
    chai
      .request(server)
      .get("/api/me")
      .set("Authorization", "Basic abc123")
      .end((err, res) => {
        res.should.have.status(401)
        done()
      })
  })

  it("should return 401 when the token was signed with a different secret", (done) => {
    const forged = jwt.sign({ id: 1, email: "demo@splitlease.com" }, "wrong-secret")

    chai
      .request(server)
      .get("/api/me")
      .set("Authorization", `Bearer ${forged}`)
      .end((err, res) => {
        res.should.have.status(401)
        res.body.should.have.property("error", "Your session has expired, please log in again")
        done()
      })
  })

  it("should return 401 when the token has expired", (done) => {
    const expired = tokenFor({ id: 1, email: "demo@splitlease.com" }, { expiresIn: -10 })

    chai
      .request(server)
      .get("/api/me")
      .set("Authorization", `Bearer ${expired}`)
      .end((err, res) => {
        res.should.have.status(401)
        done()
      })
  })

  it("should return the logged-in user when the token is valid", (done) => {
    let askedFor = null
    authService.getUserById = async (id) => {
      askedFor = id
      return { id: 1, firstName: "Demo", lastName: "User", email: "demo@splitlease.com", householdIds: [1] }
    }

    chai
      .request(server)
      .get("/api/me")
      .set("Authorization", `Bearer ${tokenFor({ id: 1, email: "demo@splitlease.com" })}`)
      .end((err, res) => {
        res.should.have.status(200)
        res.body.user.email.should.equal("demo@splitlease.com")
        askedFor.should.equal(1)
        done()
      })
  })

  it("should return 404 when the account in the token no longer exists", (done) => {
    authService.getUserById = async () => null

    chai
      .request(server)
      .get("/api/me")
      .set("Authorization", `Bearer ${tokenFor({ id: 42, email: "gone@example.com" })}`)
      .end((err, res) => {
        res.should.have.status(404)
        res.body.should.have.property("error", "Account not found")
        done()
      })
  })
})
