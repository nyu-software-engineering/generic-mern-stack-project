const { expect } = require("chai")
const sinon = require("sinon")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { registerUser } = require("../services/authService")

// fake User model so the tests never touch the real database
const makeUserModel = ({ existing = null, newest = null } = {}) => {
  const findOne = sinon.stub()
  findOne.withArgs(sinon.match.has("email")).returns({ lean: async () => existing })
  findOne.withArgs().returns({ sort: () => ({ lean: async () => newest }) })

  return {
    findOne,
    create: sinon.stub().callsFake(async (doc) => doc),
  }
}

describe("registerUser", () => {
  const form = {
    name: "Sam Rivera",
    email: "  Sam@Example.com ",
    password: "password123",
    confirmPassword: "password123",
  }

  before(() => {
    process.env.JWT_SECRET = "test-secret"
  })

  it("saves the new account and returns the user without the password", async () => {
    const UserModel = makeUserModel({ newest: { memberId: 7 } })

    const result = await registerUser(form, UserModel)

    expect(result.errors).to.equal(undefined)
    expect(result.user).to.deep.equal({
      id: 8,
      firstName: "Sam",
      lastName: "Rivera",
      email: "sam@example.com",
      householdIds: [],
      venmoHandle: "",
      zelleHandle: "",
    })
    expect(UserModel.create.calledOnce).to.equal(true)
  })

  it("stores a bcrypt hash instead of the plain password", async () => {
    const UserModel = makeUserModel()

    await registerUser(form, UserModel)

    const saved = UserModel.create.firstCall.args[0]
    expect(saved).to.not.have.property("password")
    expect(saved.passwordHash).to.not.equal("password123")
    expect(await bcrypt.compare("password123", saved.passwordHash)).to.equal(true)
  })

  it("returns a JWT for the new user", async () => {
    const UserModel = makeUserModel({ newest: { memberId: 2 } })

    const result = await registerUser(form, UserModel)
    const payload = jwt.verify(result.token, "test-secret")

    expect(payload.id).to.equal(3)
    expect(payload.email).to.equal("sam@example.com")
  })

  it("gives the first account member id 1 when the database is empty", async () => {
    const UserModel = makeUserModel()

    const result = await registerUser(form, UserModel)

    expect(result.user.id).to.equal(1)
  })

  it("rejects an email that already has an account", async () => {
    const UserModel = makeUserModel({ existing: { email: "sam@example.com" } })

    const result = await registerUser(form, UserModel)

    expect(result.emailTaken).to.equal(true)
    expect(result.errors.email).to.equal("An account with this email already exists")
    expect(UserModel.create.called).to.equal(false)
  })

  it("throws when JWT_SECRET is missing so the route returns an error", async () => {
    const saved = process.env.JWT_SECRET
    delete process.env.JWT_SECRET
    const UserModel = makeUserModel()

    let failed = false
    try {
      await registerUser(form, UserModel)
    } catch (error) {
      failed = error.message === "JWT_SECRET is not configured"
    }

    process.env.JWT_SECRET = saved
    expect(failed).to.equal(true)
  })
})
