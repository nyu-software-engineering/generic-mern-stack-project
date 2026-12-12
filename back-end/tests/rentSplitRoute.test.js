const chai = require("chai");
const chaiHttp = require("chai-http");
const sinon = require("sinon");

const app = require("../app");
const rentSplitService = require("../services/rentSplitService");

chai.use(chaiHttp);
const { expect } = chai;

describe("Rent split routes", () => {
  const originalGetSavedRentSplit = rentSplitService.getSavedRentSplit;
  const originalSaveRentSplit = rentSplitService.saveRentSplit;

  afterEach(() => {
    rentSplitService.getSavedRentSplit = originalGetSavedRentSplit;
    rentSplitService.saveRentSplit = originalSaveRentSplit;
  });

  it("returns household members and its saved rent split", async () => {
    rentSplitService.getSavedRentSplit = async () => ({
      members: [{ id: 1, firstName: "Ana", lastName: "Lopez" }],
      rentSplit: {
        householdId: 1,
        totalRent: 1200,
        shares: [{ memberId: 1, name: "Ana Lopez", amount: 1200 }],
      },
    });

    const response = await chai
      .request(app)
      .get("/api/households/1/rent-split");

    expect(response).to.have.status(200);
    expect(response.body).to.deep.equal({
      members: [{ id: 1, firstName: "Ana", lastName: "Lopez" }],
      rentSplit: {
        householdId: 1,
        totalRent: 1200,
        shares: [{ memberId: 1, name: "Ana Lopez", amount: 1200 }],
      },
    });
  });

  it("saves and returns a validated rent split", async () => {
    const split = {
      householdId: 1,
      totalRent: 1200,
      shares: [{ memberId: 1, name: "Ana Lopez", amount: 1200 }],
    };
    const saveRentSplit = sinon.stub().resolves(split);
    rentSplitService.saveRentSplit = saveRentSplit;

    const response = await chai
      .request(app)
      .post("/api/households/1/rent-split")
      .send({ totalRent: "1200.00" });

    expect(response).to.have.status(200);
    expect(response.body).to.deep.equal(split);
    expect(saveRentSplit.calledWith(1, { totalRent: 1200 })).to.equal(true);
  });

  it("rejects invalid total rent before calling the service", async () => {
    const saveRentSplit = sinon.stub();
    rentSplitService.saveRentSplit = saveRentSplit;

    const response = await chai
      .request(app)
      .post("/api/households/1/rent-split")
      .send({ totalRent: "0" });

    expect(response).to.have.status(400);
    expect(response.body.errors).to.deep.equal({
      totalRent: "Total rent must be greater than zero",
    });
    expect(saveRentSplit.called).to.equal(false);
  });

  it("returns business-rule errors from the service", async () => {
    rentSplitService.saveRentSplit = async () => ({
      errors: {
        shares: "Rent shares must add up to the total rent",
      },
    });

    const response = await chai
      .request(app)
      .post("/api/households/1/rent-split")
      .send({
        totalRent: "1200.00",
        shares: [
          { memberId: 1, amount: "1200.00" },
        ],
      })

    expect(response).to.have.status(400);
    expect(response.body.errors).to.deep.equal({
      shares: "Rent shares must add up to the total rent",
    });
  });
});