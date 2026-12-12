const { expect } = require("chai")
const { loadOverallBalance } = require("../services/overallBalanceService")

const makeUserModel = (user) => ({
  findOne: () => ({ lean: async () => user }),
})


const makeLoadBalances = (byHousehold) => async (householdId) =>
  byHousehold[householdId] || { status: 404, error: "Household not found" }

describe("overallBalanceService.loadOverallBalance", () => {
  it("adds up what the user owes across all their households", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel({ memberId: 2, householdIds: [1, 100] }),
      loadBalances: makeLoadBalances({
        1: { balances: [{ memberId: 2, owes: 10.25 }, { memberId: 3, owes: -10.25 }] },
        100: { balances: [{ memberId: 2, owes: 5 }] },
      }),
    })

    expect(result.owes).to.equal(15.25)
    expect(result.households).to.deep.equal([
      { householdId: 1, owes: 10.25 },
      { householdId: 100, owes: 5 },
    ])
  })

  it("returns a negative total when the user is owed money", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel({ memberId: 2, householdIds: [1] }),
      loadBalances: makeLoadBalances({ 1: { balances: [{ memberId: 2, owes: -20 }] } }),
    })

    expect(result.owes).to.equal(-20)
  })

  it("returns 0 when the user is in no households", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel({ memberId: 2, householdIds: [] }),
      loadBalances: makeLoadBalances({}),
    })

    expect(result.owes).to.equal(0)
    expect(result.households).to.deep.equal([])
  })

  it("skips a household whose balance cannot be worked out", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel({ memberId: 2, householdIds: [1, 99] }),
      loadBalances: makeLoadBalances({ 1: { balances: [{ memberId: 2, owes: 8 }] } }),
    })

    expect(result.owes).to.equal(8)
    expect(result.households).to.have.lengthOf(1)
  })

  it("adds cents without floating point errors", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel({ memberId: 2, householdIds: [1, 2] }),
      loadBalances: makeLoadBalances({
        1: { balances: [{ memberId: 2, owes: 0.1 }] },
        2: { balances: [{ memberId: 2, owes: 0.2 }] },
      }),
    })

    expect(result.owes).to.equal(0.3)
  })

  it("returns 404 when the account does not exist", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel(null),
      loadBalances: makeLoadBalances({}),
    })

    expect(result.status).to.equal(404)
  })
    it("treats a user with no householdIds field as being in no households", async () => {
    const result = await loadOverallBalance(2, {
      UserModel: makeUserModel({ memberId: 2 }),
      loadBalances: makeLoadBalances({}),
    })

    expect(result.owes).to.equal(0)
    expect(result.households).to.deep.equal([])
  })
})