const chai = require("chai")
const chaiHttp = require("chai-http")
const server = require("../app")
const authService = require("../services/authService")

chai.use(chaiHttp)
chai.should()

describe("POST /api/register", () => {
  // the route uses authService.registerUser, so tests swap it for a fake to avoid touching the database
  const originalRegisterUser = authService.registerUser

  afterEach(() => {
    authService.registerUser = originalRegisterUser
  })

  const form = {
    name: "Sam Rivera",
    email: "sam@example.com",
    password: "password123",
    confirmPassword: "password123",
  }

  it("should return 201 with the new user and a token when the form is valid", (done) => {
    authService.registerUser = async () => ({
      user: { id: 8, firstName: "Sam", lastName: "Rivera", email: "sam@example.com", householdIds: [] },
      token: "signed-jwt",
    })

    chai
      .request(server)
      .post("/api/register")
      .send(form)
      .end((err, res) => {
        res.should.have.status(201)
        res.body.user.id.should.equal(8)
        res.body.token.should.equal("signed-jwt")
        done()
      })
  })

  it("should return 400 with an error for every missing field", (done) => {
    let called = false
    authService.registerUser = async () => {
      called = true
    }

    chai
      .request(server)
      .post("/api/register")
      .send({})
      .end((err, res) => {
        res.should.have.status(400)
        res.body.errors.name.should.equal("Name is required")
        res.body.errors.email.should.equal("Email is required")
        res.body.errors.password.should.equal("Password is required")
        called.should.equal(false)
        done()
      })
  })

  it("should return 400 for a badly formatted email", (done) => {
    chai
      .request(server)
      .post("/api/register")
      .send({ ...form, email: "not-an-email" })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.errors.email.should.equal("Enter a valid email address")
        done()
      })
  })

  it("should return 400 when the password is too short", (done) => {
    chai
      .request(server)
      .post("/api/register")
      .send({ ...form, password: "short", confirmPassword: "short" })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.errors.password.should.equal("Password must be at least 8 characters")
        done()
      })
  })

  it("should return 400 when the passwords do not match", (done) => {
    chai
      .request(server)
      .post("/api/register")
      .send({ ...form, confirmPassword: "different123" })
      .end((err, res) => {
        res.should.have.status(400)
        res.body.errors.confirmPassword.should.equal("Passwords do not match")
        done()
      })
  })

  it("should return 409 when the email already has an account", (done) => {
    authService.registerUser = async () => ({
      errors: { email: "An account with this email already exists" },
      emailTaken: true,
    })

    chai
      .request(server)
      .post("/api/register")
      .send(form)
      .end((err, res) => {
        res.should.have.status(409)
        res.body.errors.email.should.equal("An account with this email already exists")
        done()
      })
  })

  it("should return 502 when the database cannot be reached", (done) => {
    authService.registerUser = async () => {
      throw new Error("Atlas is down")
    }

    chai
      .request(server)
      .post("/api/register")
      .send(form)
      .end((err, res) => {
        res.should.have.status(502)
        done()
      })
  })
})
