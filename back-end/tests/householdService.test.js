const { expect } = require("chai")
const { createHousehold, findHouseholdByInviteCode, joinHousehold, findHouseholdsForMember, findHouseholdById} = require("../services/householdService")
const makeHouseholdModel = () => {
  const calls = []
  return {
    calls,
    create: async (doc) => ({ _id: "abc", householdId: 100, inviteCode: "ABC123", ...doc }),
    findOne: async (filter) => { calls.push(filter); return filter.inviteCode === "ABC123" ? { name: "Maple" } : null },
    findOneAndUpdate: async (filter, update) => { calls.push({ filter, update }); return { householdId: 100, members_ids: [2, 5] } },
    find: async (filter) => { calls.push(filter); return [{ name: "Maple" }] },
  }
}
describe("householdService.createHousehold", () => {

  it("should create a household with the given name and an invite code", async () => {
    const result = await createHousehold({ name: "Maple St Apartment", address: "1 Main St", ownerId: 1 },
    makeHouseholdModel()
  )
    expect(result.errors).to.equal(undefined)
    expect(result.household.name).to.equal("Maple St Apartment")
    expect(result.household.invite_code).to.equal("ABC123")
    expect(result.household.owner_id).to.equal(1)
    expect(result.household.household_id).to.equal(100)
  })

  it("should return an invite link to the Join Household page", async () => {
    const result = await createHousehold({ name: "Maple St Apartment", address: "1 Main St" }, makeHouseholdModel())
    expect(result.inviteLink).to.equal("/join-household?code=ABC123")
  })

  it("should trim spaces around the household name", async () => {
    const result = await createHousehold(
      { name: "   Loft 4B   ", address: "1 Main St" },
      makeHouseholdModel()
    )
    expect(result.household.name).to.equal("Loft 4B")
  })

  it("should return an error when the name is missing", async () => {
    const result = await createHousehold({}, makeHouseholdModel())

    expect(result.household).to.equal(undefined)
    expect(result.errors.name).to.equal("Household name is required")
  })

  it("should return an error when the name is only spaces", async () => {
    const result = await createHousehold({ name: "    " }, makeHouseholdModel())

    expect(result.errors.name).to.equal("Household name is required")
  })

  it("should return an error when the name is longer than 50 characters", async () => {
    const result = await createHousehold({ name: "a".repeat(51) }, makeHouseholdModel())

    expect(result.errors.name).to.equal("Household name must be 50 characters or less")
  })

  it("should set owner_id to null when no owner is given", async () => {
    const result = await createHousehold({ name: "No Owner House", address: "1 Main St" }, makeHouseholdModel()
)

    expect(result.household.owner_id).to.equal(null)
    expect(result.household.members_ids).to.deep.equal([])
  })
  it("should return an error when the address is missing", async () => {
    const result = await createHousehold({ name: "Maple" }, makeHouseholdModel())

    expect(result.errors.address).to.equal("Address is required")
  })

  it("should save the owner as the first member", async () => {
    const result = await createHousehold(
      { name: "Maple", address: "1 Main St", ownerId: 2 },
      makeHouseholdModel()
    )

    expect(result.household.members_ids).to.deep.equal([2])
  })

})

describe("householdService.findHouseholdByInviteCode", () => {
  it("should search with the code trimmed and in capitals", async () => {
    const model = makeHouseholdModel()
    const found = await findHouseholdByInviteCode("  abc123 ", model)

    expect(model.calls[0]).to.deep.equal({ inviteCode: "ABC123" })
    expect(found.name).to.equal("Maple")
  })

  it("should return null for an empty code", async () => {
    const found = await findHouseholdByInviteCode("", makeHouseholdModel())

    expect(found).to.equal(null)
  })
})

describe("householdService.joinHousehold", () => {
  it("should add the member with $addToSet as a number", async () => {
    const model = makeHouseholdModel()
    await joinHousehold("abc123", "5", model)

    expect(model.calls[0].filter).to.deep.equal({ inviteCode: "ABC123" })
    expect(model.calls[0].update).to.deep.equal({ $addToSet: { members_ids: 5 } })
  })

  it("should return null when the code is empty", async () => {
    const result = await joinHousehold("", 5, makeHouseholdModel())

    expect(result).to.equal(null)
  })

  it("should return null when there is no member", async () => {
    const result = await joinHousehold("ABC123", null, makeHouseholdModel())

    expect(result).to.equal(null)
  })
})

describe("householdService.findHouseholdsForMember", () => {
  it("should find households whose members_ids contain the member", async () => {
    const model = makeHouseholdModel()
    const list = await findHouseholdsForMember("2", model)

    expect(model.calls[0]).to.deep.equal({ members_ids: 2 })
    expect(list).to.have.lengthOf(1)
  })
})
describe("householdService.findHouseholdById", () => {
  it("should look up the household by its numeric id", async () => {
    const calls = []
    const model = { findOne: async (filter) => { calls.push(filter); return { name: "Forster DB" } } }

    const household = await findHouseholdById("101", model)

    expect(calls[0]).to.deep.equal({ householdId: 101 })
    expect(household.name).to.equal("Forster DB")
  })

  it("should return null without querying when the id is not a number", async () => {
    const calls = []
    const model = { findOne: async (filter) => { calls.push(filter); return {} } }

    expect(await findHouseholdById("abc", model)).to.equal(null)
    expect(calls).to.have.lengthOf(0)
  })
})

