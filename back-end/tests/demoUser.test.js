const { expect } = require("chai")
const bcrypt = require("bcryptjs")
const { ensureDemoUser } = require("../services/demoUser")

// fake User model backed by a plain array, so the tests never touch the real database
const makeUserModel = (accounts = []) => {
  const matches = (account, query) =>
    Object.entries(query).every(([key, value]) => account[key] === value)

  return {
    accounts,
    findOne: (query) => {
      if (!query) {
        const newest = [...accounts].sort((a, b) => b.memberId - a.memberId)[0] || null
        return { sort: () => ({ lean: async () => newest }) }
      }
      return { lean: async () => accounts.find((a) => matches(a, query)) || null }
    },
    create: async (doc) => {
      accounts.push(doc)
      return doc
    },
  }
}

describe("ensureDemoUser", () => {
  it("creates the demo account when the database does not have it", async () => {
    const UserModel = makeUserModel()

    const created = await ensureDemoUser(UserModel)

    expect(created).to.equal(true)
    expect(UserModel.accounts).to.have.lengthOf(1)
    expect(UserModel.accounts[0].email).to.equal("demo@splitlease.com")
    expect(UserModel.accounts[0].memberId).to.equal(1)
  })

  it("stores the demo password as a bcrypt hash that matches password123", async () => {
    const UserModel = makeUserModel()

    await ensureDemoUser(UserModel)
    const demo = UserModel.accounts[0]

    expect(demo).to.not.have.property("password")
    expect(await bcrypt.compare("password123", demo.passwordHash)).to.equal(true)
  })

  it("keeps the demo's households from the mock data", async () => {
    const UserModel = makeUserModel()

    await ensureDemoUser(UserModel)

    expect(UserModel.accounts[0].householdIds).to.deep.equal([1, 2, 3])
  })

  it("does nothing when the demo account already exists", async () => {
    const UserModel = makeUserModel([{ memberId: 1, email: "demo@splitlease.com" }])

    const created = await ensureDemoUser(UserModel)

    expect(created).to.equal(false)
    expect(UserModel.accounts).to.have.lengthOf(1)
  })

  it("uses the next free member id when id 1 is already taken", async () => {
    const UserModel = makeUserModel([{ memberId: 1, email: "sam@example.com" }])

    await ensureDemoUser(UserModel)

    expect(UserModel.accounts[1].email).to.equal("demo@splitlease.com")
    expect(UserModel.accounts[1].memberId).to.equal(2)
  })

  it("does not crash when another server creates the demo account at the same moment", async () => {
    const UserModel = makeUserModel()
    UserModel.create = async () => {
      const error = new Error("E11000 duplicate key")
      error.code = 11000
      throw error
    }

    const created = await ensureDemoUser(UserModel)

    expect(created).to.equal(false)
  })

  it("still reports other database errors", async () => {
    const UserModel = makeUserModel()
    UserModel.create = async () => {
      throw new Error("Atlas is down")
    }

    let message = null
    try {
      await ensureDemoUser(UserModel)
    } catch (error) {
      message = error.message
    }

    expect(message).to.equal("Atlas is down")
  })
})
