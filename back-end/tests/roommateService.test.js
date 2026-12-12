const { expect } = require("chai")
const { removeRoommate } = require("../services/roommateService")

// fake User model backed by a plain array, so the tests never touch the real database
// household 1 has Ana (1) and Ben (2); Cleo (3) lives in household 2
const makeUserModel = () => {
  const users = [
    { memberId: 1, firstName: "Ana", lastName: "Lopez", email: "ana@example.com", passwordHash: "hash1", householdIds: [1] },
    { memberId: 2, firstName: "Ben", lastName: "Park", email: "ben@example.com", passwordHash: "hash2", householdIds: [1, 2] },
    { memberId: 3, firstName: "Cleo", lastName: "Diaz", email: "cleo@example.com", passwordHash: "hash3", householdIds: [2] },
  ]

  return {
    users,
    lookups: 0,
    updates: [],
    findOne(query) {
      this.lookups += 1
      const user = users.find((u) => u.memberId === query.memberId && u.householdIds.includes(query.householdIds))
      return { lean: async () => (user ? { ...user, householdIds: [...user.householdIds] } : null) }
    },
    async updateOne(filter, change) {
      this.updates.push({ filter, change })
      const user = users.find((u) => u.memberId === filter.memberId)
      user.householdIds = user.householdIds.filter((id) => id !== change.$pull.householdIds)
      return { modifiedCount: 1 }
    },
  }
}

const settled = async () => ({})

describe("roommateService.removeRoommate", () => {
  it("removes the household from the roommate in the database", async () => {
    const UserModel = makeUserModel()

    const result = await removeRoommate({ householdId: 1, memberId: 2, requesterId: 1 }, { UserModel, loadBalances: settled })

    expect(result.removed).to.deep.equal({ id: 2, firstName: "Ben", lastName: "Park", householdId: 1 })
    expect(UserModel.updates).to.deep.equal([{ filter: { memberId: 2 }, change: { $pull: { householdIds: 1 } } }])
  })

  it("keeps the roommate's other households", async () => {
    const UserModel = makeUserModel()

    await removeRoommate({ householdId: 1, memberId: 2, requesterId: 1 }, { UserModel, loadBalances: settled })

    expect(UserModel.users[1].householdIds).to.deep.equal([2])
  })

  it("accepts ids sent as strings, like the ones in the URL", async () => {
    const UserModel = makeUserModel()

    const result = await removeRoommate({ householdId: "1", memberId: "2", requesterId: "1" }, { UserModel, loadBalances: settled })

    expect(result.removed.id).to.equal(2)
  })

  it("never returns the removed roommate's password hash or email", async () => {
    const result = await removeRoommate({ householdId: 1, memberId: 2, requesterId: 1 }, { UserModel: makeUserModel(), loadBalances: settled })

    expect(result.removed).to.not.have.property("passwordHash")
    expect(result.removed).to.not.have.property("email")
  })

  it("returns 403 and changes nothing when the person removing is not in the household", async () => {
    const UserModel = makeUserModel()

    const result = await removeRoommate({ householdId: 1, memberId: 2, requesterId: 3 }, { UserModel, loadBalances: settled })

    expect(result.status).to.equal(403)
    expect(result.error).to.equal("Only members of this household can remove roommates")
    expect(UserModel.updates).to.have.lengthOf(0)
  })

  it("returns 404 when the roommate is not in the household", async () => {
    const UserModel = makeUserModel()

    const result = await removeRoommate({ householdId: 1, memberId: 3, requesterId: 1 }, { UserModel, loadBalances: settled })

    expect(result.status).to.equal(404)
    expect(result.error).to.equal("This person is not a member of the household")
    expect(UserModel.updates).to.have.lengthOf(0)
  })

  it("returns 404 when the roommate does not exist at all", async () => {
    const result = await removeRoommate({ householdId: 1, memberId: 99, requesterId: 1 }, { UserModel: makeUserModel(), loadBalances: settled })

    expect(result.status).to.equal(404)
  })

  it("returns 409 and changes nothing while the roommate still owes money", async () => {
    const UserModel = makeUserModel()
    const owesMoney = async () => ({ 2: 42.5 })

    const result = await removeRoommate({ householdId: 1, memberId: 2, requesterId: 1 }, { UserModel, loadBalances: owesMoney })

    expect(result.status).to.equal(409)
    expect(result.error).to.equal("Ben still has an outstanding balance of $42.50. Settle it before removing them.")
    expect(UserModel.updates).to.have.lengthOf(0)
  })

  it("also blocks the removal when the household owes the roommate money", async () => {
    const isOwed = async () => ({ 2: -10 })

    const result = await removeRoommate({ householdId: 1, memberId: 2, requesterId: 1 }, { UserModel: makeUserModel(), loadBalances: isOwed })

    expect(result.status).to.equal(409)
  })

  it("checks the balance for the right household", async () => {
    let checked = null
    const trackBalances = async (householdId) => {
      checked = householdId
      return {}
    }

    await removeRoommate({ householdId: "1", memberId: 2, requesterId: 1 }, { UserModel: makeUserModel(), loadBalances: trackBalances })

    expect(checked).to.equal(1)
  })

  it("returns 400 when someone tries to remove themselves", async () => {
    const result = await removeRoommate({ householdId: 1, memberId: 1, requesterId: 1 }, { UserModel: makeUserModel(), loadBalances: settled })

    expect(result.status).to.equal(400)
    expect(result.error).to.equal("You cannot remove yourself from the household")
  })

  it("returns 400 without touching the database when an id is not a number", async () => {
    const UserModel = makeUserModel()

    const result = await removeRoommate({ householdId: "abc", memberId: 2, requesterId: 1 }, { UserModel, loadBalances: settled })

    expect(result.status).to.equal(400)
    expect(UserModel.lookups).to.equal(0)
  })

  it("returns 400 when the requester id is missing", async () => {
    const result = await removeRoommate({ householdId: 1, memberId: 2 }, { UserModel: makeUserModel(), loadBalances: settled })

    expect(result.status).to.equal(400)
  })

  it("passes database errors up to the route", async () => {
    const UserModel = makeUserModel()
    UserModel.updateOne = async () => {
      throw new Error("Atlas is down")
    }

    let message = null
    try {
      await removeRoommate({ householdId: 1, memberId: 2, requesterId: 1 }, { UserModel, loadBalances: settled })
    } catch (error) {
      message = error.message
    }

    expect(message).to.equal("Atlas is down")
  })
})
