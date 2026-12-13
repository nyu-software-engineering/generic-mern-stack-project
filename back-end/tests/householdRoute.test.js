const chai = require("chai")
const chaiHttp = require("chai-http")
const server = require("../app")
const sinon = require("sinon")

const householdService = require("../services/householdService")
const User = require("../models/User")
const { authHeaderFor } = require("./helpers/balanceTestSupport")

chai.use(chaiHttp)
const { expect } = chai
chai.should()

describe("POST /api/households", () => {
  afterEach(() => sinon.restore())

  const created = {
    household: { household_id: 100, name: "Maple", invite_code: "ABC123" },
    inviteLink: "/join-household?code=ABC123",
  }

  it("should return 201 and use the logged-in user as the owner", async () => {
    const create = sinon.stub(householdService, "createHousehold").resolves(created)
    sinon.stub(User, "updateOne").resolves()

    const res = await chai.request(server)
      .post("/api/households")
      .set(authHeaderFor(2))
      .send({ name: "Maple", address: "1 Main St", ownerId: 99 })

    expect(res).to.have.status(201)
    expect(res.body.household.invite_code).to.equal("ABC123")
    expect(create.firstCall.args[0]).to.include({ name: "Maple", address: "1 Main St", ownerId: 2 })
  })

  it("should return 400 when the name is missing", async () => {
    const create = sinon.stub(householdService, "createHousehold")

    const res = await chai.request(server)
      .post("/api/households")
      .set(authHeaderFor(2))
      .send({ address: "1 Main St" })

    expect(res).to.have.status(400)
    expect(res.body.errors.name).to.equal("Household name is required")
    expect(create.called).to.equal(false)
  })

  it("should return 400 when the address is missing", async () => {
    const res = await chai.request(server)
      .post("/api/households")
      .set(authHeaderFor(2))
      .send({ name: "Maple" })

    expect(res).to.have.status(400)
    expect(res.body.errors.address).to.equal("Address is required")
  })

  it("should return 400 when the name is longer than 50 characters", async () => {
    const res = await chai.request(server)
      .post("/api/households")
      .set(authHeaderFor(2))
      .send({ name: "a".repeat(51), address: "1 Main St" })

    expect(res).to.have.status(400)
    expect(res.body.errors.name).to.equal("Household name must be 50 characters or less")
  })

  it("should return 401 when nobody is logged in", async () => {
    const res = await chai.request(server)
      .post("/api/households")
      .send({ name: "Maple", address: "1 Main St" })

    expect(res).to.have.status(401)
  })
})

describe("GET /api/households/invite/:code", () => {
  afterEach(() => sinon.restore())

  it("should return the household preview", async () => {
    sinon.stub(householdService, "findHouseholdByInviteCode").resolves({
      householdId: 100, name: "Maple", address: "1 Main St", inviteCode: "ABC123", members_ids: [2],
    })

    const res = await chai.request(server).get("/api/households/invite/ABC123")

    expect(res).to.have.status(200)
    expect(res.body.household.household_name).to.equal("Maple")
    expect(res.body.household.member_count).to.equal(1)
  })

  it("should return 404 for a code that does not exist", async () => {
    sinon.stub(householdService, "findHouseholdByInviteCode").resolves(null)

    const res = await chai.request(server).get("/api/households/invite/FFFFFF")

    expect(res).to.have.status(404)
  })
})

describe("POST /api/households/join", () => {
  afterEach(() => sinon.restore())

  it("should add the logged-in user and update their householdIds", async () => {
    const join = sinon.stub(householdService, "joinHousehold")
      .resolves({ householdId: 100, name: "Maple", members_ids: [2, 5] })
    const update = sinon.stub(User, "updateOne").resolves()

    const res = await chai.request(server)
      .post("/api/households/join")
      .set(authHeaderFor(5))
      .send({ inviteCode: "abc123" })

    expect(res).to.have.status(200)
    expect(res.body.household.member_count).to.equal(2)
    expect(join.calledWith("ABC123", 5)).to.equal(true)
    expect(update.calledWith({ memberId: 5 }, { $addToSet: { householdIds: 100 } })).to.equal(true)
  })

  it("should return 404 when the code does not match a household", async () => {
    sinon.stub(householdService, "joinHousehold").resolves(null)

    const res = await chai.request(server)
      .post("/api/households/join")
      .set(authHeaderFor(5))
      .send({ inviteCode: "FFFFFF" })

    expect(res).to.have.status(404)
  })

  it("should return 400 for a badly formatted code", async () => {
    const join = sinon.stub(householdService, "joinHousehold")

    const res = await chai.request(server)
      .post("/api/households/join")
      .set(authHeaderFor(5))
      .send({ inviteCode: "xyz" })

    expect(res).to.have.status(400)
    expect(res.body.errors).to.have.property("inviteCode")
    expect(join.called).to.equal(false)
  })

  it("should return 401 when nobody is logged in", async () => {
    const res = await chai.request(server)
      .post("/api/households/join")
      .send({ inviteCode: "ABC123" })

    expect(res).to.have.status(401)
  })
})

describe("GET /api/my-households", () => {
  afterEach(() => sinon.restore())

  it("should return the logged-in user's households", async () => {
    const find = sinon.stub(householdService, "findHouseholdsForMember").resolves([{ name: "Maple" }])

    const res = await chai.request(server)
      .get("/api/my-households")
      .set(authHeaderFor(2))

    expect(res).to.have.status(200)
    expect(res.body).to.have.lengthOf(1)
    expect(find.calledWith(2)).to.equal(true)
  })

  it("should return 401 when nobody is logged in", async () => {
    const res = await chai.request(server).get("/api/my-households")

    expect(res).to.have.status(401)
  })
})

describe("GET /api/households/:householdId/members", () => {
  afterEach(() => sinon.restore())

  it("should return the members of the household", async () => {
    sinon.stub(User, "find").returns({
      lean: async () => [{ memberId: 2, firstName: "Demo", lastName: "User" }],
    })

    const res = await chai.request(server)
      .get("/api/households/100/members")
      .set(authHeaderFor(2))

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal([{ id: 2, first_name: "Demo", last_name: "User" }])
  })

  it("should return 400 when the household id is not a number", async () => {
    const res = await chai.request(server)
      .get("/api/households/abc/members")
      .set(authHeaderFor(2))

    expect(res).to.have.status(400)
  })
})


describe("GET /api/households/:householdId", () => {
  afterEach(() => sinon.restore())

  it("should return the household's name and invite code to a member", async () => {
    sinon.stub(User, "exists").resolves({ _id: "u1" })
    sinon.stub(householdService, "findHouseholdById").resolves({
      householdId: 101, name: "Forster DB", address: "510 Testing Drive", inviteCode: "648811",
    })

    const res = await chai.request(server).get("/api/households/101").set(authHeaderFor(4))

    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({
      household_id: 101, name: "Forster DB", address: "510 Testing Drive", invite_code: "648811",
    })
  })

  it("should return 403 to someone outside the household", async () => {
    sinon.stub(User, "exists").resolves(null)
    const find = sinon.stub(householdService, "findHouseholdById")

    const res = await chai.request(server).get("/api/households/101").set(authHeaderFor(9))

    expect(res).to.have.status(403)
    expect(find.called).to.equal(false)
  })

  it("should return 404 when the household does not exist", async () => {
    sinon.stub(User, "exists").resolves({ _id: "u1" })
    sinon.stub(householdService, "findHouseholdById").resolves(null)

    const res = await chai.request(server).get("/api/households/999").set(authHeaderFor(4))

    expect(res).to.have.status(404)
  })

  it("should return 400 when the id is not a number", async () => {
    const res = await chai.request(server).get("/api/households/abc").set(authHeaderFor(4))

    expect(res).to.have.status(400)
  })

  it("should return 401 when nobody is logged in", async () => {
    const res = await chai.request(server).get("/api/households/101")

    expect(res).to.have.status(401)
  })
})
