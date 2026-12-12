const chai = require("chai")
const chaiHttp = require("chai-http")
const server = require("../app")
const {
  authHeaderFor,
  sinon,
  stubBalanceModels,
} = require("./helpers/balanceTestSupport");

chai.use(chaiHttp)
chai.should()

describe("GET /api/households/:householdId/debts", () => {
  beforeEach(() => stubBalanceModels());
  afterEach(() => sinon.restore());

  it("should return a list of who owes whom", (done) => {
    chai
      .request(server)
      .get("/api/households/2/debts")
      .set(authHeaderFor(1))
      .end((err, res) => {
        res.should.have.status(200)
        res.body.should.have.property("householdId", 2)
        res.body.debts.should.be.an("array").with.lengthOf(2)

        done()
      })
  })
  it("should split one person's debt between two people when needed", (done) => {
    chai
      .request(server)
      .get("/api/households/2/debts")
      .set(authHeaderFor(1))
      .end((err, res) => {
        res.should.have.status(200);
        res.body.debts.should.have.lengthOf(2);
        res.body.debts[0].should.include({
          fromMemberId: 3, toMemberId: 1, amount: 10,
        });
        res.body.debts[1].should.include({
          fromMemberId: 3, toMemberId: 2, amount: 10,
        });

        done()
      })
  })
  it("should return an empty list when everyone is even", (done) => {
    chai
      .request(server)
      .get("/api/households/3/debts")
      .set(authHeaderFor(1))
      .end((err, res) => {
        res.should.have.status(200)
        res.body.debts.should.be.an("array").that.is.empty

        done()
      })
  })

  it("should return 400 when the household id is not a number", (done) => {
    chai
      .request(server)
      .get("/api/households/abc/debts")
      .set(authHeaderFor(1))
      .end((err, res) => {
        res.should.have.status(400)

        done()
      })
  })
  it("should return 404 when the household does not exist", (done) => {
    chai
      .request(server)
      .get("/api/households/99/debts")
      .set(authHeaderFor(1))
      .end((err, res) => {
        res.should.have.status(404)

        done()
      })
  })
})