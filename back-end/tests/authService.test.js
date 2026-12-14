const { expect } = require("chai")
const bcrypt = require("bcryptjs")
const { loginUser, getUserById } = require("../services/authService")

// fake User model with two saved accounts, so the tests never touch the real database
const makeUserModel = async () => {
  const accounts = [
    {
      memberId: 1,
      firstName: "Demo",
      lastName: "User",
      email: "demo@splitlease.com",
      passwordHash: await bcrypt.hash("password123", 4),
      householdIds: [1],
    },
    {
      memberId: 2,
      firstName: "Maya",
      lastName: "Lee",
      email: "maya@example.com",
      passwordHash: await bcrypt.hash("secret456", 4),
      householdIds: [2],
    },
  ]

  const matches = (account, query) =>
    Object.entries(query).every(([key, value]) => account[key] === value)

  return {
    findOne: (query) => ({ lean: async () => accounts.find((a) => matches(a, query)) || null }),
  }
}

describe("loginUser", () => {
  let UserModel

  before(async () => {
    UserModel = await makeUserModel()
  })

  it("returns the user when the email and password match a saved account", async () => {
    const user = await loginUser("demo@splitlease.com", "password123", UserModel)

    expect(user).to.deep.equal({
      id: 1,
      firstName: "Demo",
      lastName: "User",
      email: "demo@splitlease.com",
      householdIds: [1],
      venmoHandle: "",
      zelleHandle: "",
    })
  })

  it("ignores capital letters and extra spaces in the email", async () => {
    const user = await loginUser("  DEMO@SplitLease.com ", "password123", UserModel)

    expect(user.id).to.equal(1)
  })

  it("never returns the password or its hash", async () => {
    const user = await loginUser("demo@splitlease.com", "password123", UserModel)

    expect(user).to.not.have.property("password")
    expect(user).to.not.have.property("passwordHash")
  })

  it("returns null when the password is wrong", async () => {
    const user = await loginUser("demo@splitlease.com", "wrongpass", UserModel)

    expect(user).to.equal(null)
  })

  it("returns null when no account has that email", async () => {
    const user = await loginUser("nobody@example.com", "password123", UserModel)

    expect(user).to.equal(null)
  })

  it("does not accept another account's password", async () => {
    const user = await loginUser("demo@splitlease.com", "secret456", UserModel)

    expect(user).to.equal(null)
  })
})

describe("getUserById", () => {
  let UserModel

  before(async () => {
    UserModel = await makeUserModel()
  })

  it("returns the account for the id stored in the token", async () => {
    const user = await getUserById(2, UserModel)

    expect(user.email).to.equal("maya@example.com")
    expect(user).to.not.have.property("passwordHash")
  })

  it("returns null when the account no longer exists", async () => {
    const user = await getUserById(99, UserModel)

    expect(user).to.equal(null)
  })
})
