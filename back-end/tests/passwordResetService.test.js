const { expect } = require("chai")
const bcrypt = require("bcryptjs")
const { requestPasswordReset, resetPassword, hashToken } = require("../services/passwordResetService")

// fake User model backed by a plain array, so the tests never touch the real database
const makeUserModel = () => {
  const users = [
    { memberId: 1, firstName: "Ana", email: "ana@example.com", passwordHash: "old-hash", resetTokenHash: null, resetTokenExpires: null },
  ]

  const matches = (user, query) =>
    Object.entries(query).every(([key, value]) => {
      if (value && value.$gt) return user[key] && user[key] > value.$gt
      return user[key] === value
    })

  return {
    users,
    findOne: (query) => ({ lean: async () => users.find((u) => matches(u, query)) || null }),
    updateOne: async (filter, change) => {
      const user = users.find((u) => matches(u, filter))
      Object.assign(user, change.$set)
      return { modifiedCount: 1 }
    },
  }
}

const noon = new Date("2026-12-08T12:00:00Z")
const minutesAfterNoon = (minutes) => () => new Date(noon.getTime() + minutes * 60 * 1000)

describe("passwordResetService.requestPasswordReset", () => {
  it("returns a token for an account that exists", async () => {
    const result = await requestPasswordReset("ana@example.com", {
      UserModel: makeUserModel(),
      createToken: () => "abc123",
    })

    expect(result).to.deep.equal({ token: "abc123", firstName: "Ana" })
  })

  it("saves only a hash of the token, never the token itself", async () => {
    const UserModel = makeUserModel()

    await requestPasswordReset("ana@example.com", { UserModel, createToken: () => "abc123" })

    expect(UserModel.users[0].resetTokenHash).to.equal(hashToken("abc123"))
    expect(UserModel.users[0].resetTokenHash).to.not.equal("abc123")
  })

  it("makes the link expire after 30 minutes", async () => {
    const UserModel = makeUserModel()

    await requestPasswordReset("ana@example.com", { UserModel, now: () => noon, createToken: () => "abc123" })

    expect(UserModel.users[0].resetTokenExpires.toISOString()).to.equal("2026-12-08T12:30:00.000Z")
  })

  it("finds the account even with capital letters or spaces in the email", async () => {
    const result = await requestPasswordReset("  ANA@Example.com ", { UserModel: makeUserModel() })

    expect(result).to.not.equal(null)
  })

  it("returns null and saves nothing when no account has that email", async () => {
    const UserModel = makeUserModel()

    const result = await requestPasswordReset("nobody@example.com", { UserModel })

    expect(result).to.equal(null)
    expect(UserModel.users[0].resetTokenHash).to.equal(null)
  })

  it("makes a long random token by default", async () => {
    const result = await requestPasswordReset("ana@example.com", { UserModel: makeUserModel() })

    expect(result.token).to.match(/^[0-9a-f]{64}$/)
  })
})

describe("passwordResetService.resetPassword", () => {
  const withResetLink = async () => {
    const UserModel = makeUserModel()
    await requestPasswordReset("ana@example.com", { UserModel, now: () => noon, createToken: () => "abc123" })
    return UserModel
  }

  it("saves the new password as a bcrypt hash", async () => {
    const UserModel = await withResetLink()

    const result = await resetPassword("abc123", "newpassword1", { UserModel, now: minutesAfterNoon(10) })

    expect(result).to.deep.equal({ ok: true })
    expect(await bcrypt.compare("newpassword1", UserModel.users[0].passwordHash)).to.equal(true)
  })

  it("makes the link stop working after it is used once", async () => {
    const UserModel = await withResetLink()

    await resetPassword("abc123", "newpassword1", { UserModel, now: minutesAfterNoon(10) })
    const second = await resetPassword("abc123", "anotherpass2", { UserModel, now: minutesAfterNoon(11) })

    expect(UserModel.users[0].resetTokenHash).to.equal(null)
    expect(second.error).to.include("invalid or has expired")
  })

  it("rejects a wrong token and keeps the old password", async () => {
    const UserModel = await withResetLink()

    const result = await resetPassword("wrong-token", "newpassword1", { UserModel, now: minutesAfterNoon(10) })

    expect(result.error).to.equal("This reset link is invalid or has expired. Ask for a new one.")
    expect(UserModel.users[0].passwordHash).to.equal("old-hash")
  })

  it("rejects a link that is more than 30 minutes old", async () => {
    const UserModel = await withResetLink()

    const result = await resetPassword("abc123", "newpassword1", { UserModel, now: minutesAfterNoon(31) })

    expect(result.error).to.include("invalid or has expired")
    expect(UserModel.users[0].passwordHash).to.equal("old-hash")
  })
})
