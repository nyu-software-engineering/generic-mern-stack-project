const chai = require("chai")
const chaiHttp = require("chai-http")
const sinon = require("sinon")
const server = require("../app")
const overallBalanceService = require("../services/overallBalanceService")
const { authHeaderFor } = require("./helpers/balanceTestSupport")

chai.use(chaiHttp)
const { expect } = chai

describe("GET /api/me/balance", () => {
  afterEach(() => sinon.restore())

  it("returns the logged-in user's overall balance", async () => {
    const load = sinon.stub(overallBalanceService, "loadOverallBalance")
      .resolves({ memberId: 2, owes: 15.25, households: [] })

    const res = await chai.request(server)
      .get("/api/me/balance")
      .set(authHeaderFor(2))

    expect(res).to.have.status(200)
    expect(res.body.owes).to.equal(15.25)
    expect(load.calledWith(2)).to.equal(true)
  })

  it("returns 404 when the account does not exist", async () => {
    sinon.stub(overallBalanceService, "loadOverallBalance")
      .resolves({ status: 404, error: "Account not found" })

    const res = await chai.request(server)
      .get("/api/me/balance")
      .set(authHeaderFor(2))

    expect(res).to.have.status(404)
  })

  it("returns 401 when nobody is logged in", async () => {
    const res = await chai.request(server).get("/api/me/balance")

    expect(res).to.have.status(401)
  })
})