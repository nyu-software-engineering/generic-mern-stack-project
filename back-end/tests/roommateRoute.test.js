const chai = require("chai")
const chaiHttp = require("chai-http")
const jwt = require("jsonwebtoken")
const server = require("../app")
const roommateService = require("../services/roommateService")
const { sinon, stubBalanceModels } = require("./helpers/balanceTestSupport")

chai.use(chaiHttp)
chai.should()

describe("DELETE /api/households/:householdId/members/:memberId", () => {
  // the route uses roommateService.removeRoommate, so tests swap it for a fake to avoid the real database
  const originalRemoveRoommate = roommateService.removeRoommate
  let token

  before(() => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret"
    // logged in as member 1
    token = jwt.sign({ id: 1, email: "ana@example.com" }, process.env.JWT_SECRET)
  })

  afterEach(() => {
    roommateService.removeRoommate = originalRemoveRoommate
    sinon.restore()
  })

  it("should return 200 with the removed roommate", (done) => {
    roommateService.removeRoommate = async () => ({
      removed: { id: 2, firstName: "Ben", lastName: "Park", householdId: 1 },
    })

    chai
      .request(server)
      .delete("/api/households/1/members/2")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(200)
        res.body.removed.id.should.equal(2)
        res.body.removed.firstName.should.equal("Ben")
        done()
      })
  })

  it("should use the logged-in user from the JWT as the person removing", (done) => {
    let received = null
    roommateService.removeRoommate = async (input) => {
      received = input
      return { removed: { id: 2 } }
    }

    chai
      .request(server)
      .delete("/api/households/1/members/2")
      .set("Authorization", `Bearer ${token}`)
      .send({ requesterId: 99 })
      .end(() => {
        received.should.deep.equal({ householdId: 1, memberId: 2, requesterId: 1 })
        done()
      })
  })

  it("passes calculated saved balances to the removal service", async () => {
    stubBalanceModels()

    let balances
    roommateService.removeRoommate = async (input, { loadBalances }) => {
      balances = await loadBalances(input.householdId)
      return { removed: { id: 2 } }
    }

    const response = await chai.request(server)
      .delete("/api/households/1/members/2")
      .set("Authorization", `Bearer ${token}`)

    response.should.have.status(200)
    balances.should.deep.equal({ 1: -80, 2: 40, 3: 40 })
  })

  it("should return 401 when nobody is logged in", (done) => {
    let called = false
    roommateService.removeRoommate = async () => {
      called = true
      return { removed: { id: 2 } }
    }

    chai
      .request(server)
      .delete("/api/households/1/members/2")
      .end((err, res) => {
        res.should.have.status(401)
        called.should.equal(false)
        done()
      })
  })

  it("should return 400 when the household id is not a number", (done) => {
    chai
      .request(server)
      .delete("/api/households/abc/members/2")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(400)
        res.body.error.should.equal("householdId must be a positive integer")
        done()
      })
  })

  it("should return 400 when the member id is not a number", (done) => {
    chai
      .request(server)
      .delete("/api/households/1/members/ben")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(400)
        res.body.error.should.equal("memberId must be a positive integer")
        done()
      })
  })

  it("should return 403 when the person removing is not in the household", (done) => {
    roommateService.removeRoommate = async () => ({
      status: 403,
      error: "Only members of this household can remove roommates",
    })

    chai
      .request(server)
      .delete("/api/households/1/members/2")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(403)
        res.body.error.should.equal("Only members of this household can remove roommates")
        done()
      })
  })

  it("should return 404 when the roommate is not in the household", (done) => {
    roommateService.removeRoommate = async () => ({
      status: 404,
      error: "This person is not a member of the household",
    })

    chai
      .request(server)
      .delete("/api/households/1/members/3")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(404)
        done()
      })
  })

  it("should return 409 when the roommate has an outstanding balance", (done) => {
    roommateService.removeRoommate = async () => ({
      status: 409,
      error: "Ben still has an outstanding balance of $42.50. Settle it before removing them.",
    })

    chai
      .request(server)
      .delete("/api/households/1/members/2")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(409)
        res.body.error.should.include("outstanding balance")
        done()
      })
  })

  it("should return 502 when the database cannot be reached", (done) => {
    roommateService.removeRoommate = async () => {
      throw new Error("Atlas is down")
    }

    chai
      .request(server)
      .delete("/api/households/1/members/2")
      .set("Authorization", `Bearer ${token}`)
      .end((err, res) => {
        res.should.have.status(502)
        done()
      })
  })
})
