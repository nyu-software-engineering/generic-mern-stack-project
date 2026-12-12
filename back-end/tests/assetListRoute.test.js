const chai = require("chai");
const chaiHttp = require("chai-http");
const app = require("../app");
const sinon = require("sinon");
const Asset = require("../models/Asset");

const { stubUsersFromMockData } = require("./helpers/mockHouseholdUsers");

const { expect } = chai;
chai.use(chaiHttp);

const getItems = (householdId, memberId) =>
  chai
    .request(app)
    .get(`/api/households/${householdId}/assets`)
    .query({ memberId });

    const fakeDocs = [
  {
    _id: "a1",
    name: "Vacuum",
    description: "Nulla nisl.",
    price: 457.52,
    currentValue: null,
    datePurchased: "05/18/2026",
    paidBy: ["Demo User"],
    householdId: 1,
    ownerId: null,
    image: null,
  },
  {
    _id: "a2",
    name: "Air Fryer",
    description: "",
    price: 195.44,
    currentValue: 150,
    datePurchased: "04/27/2026",
    paidBy: ["Jane Doe", "Demo User"],
    householdId: 1,
    ownerId: null,
    image: null,
  },
];

describe("GET /api/households/:householdId/assets", () => {
  let sortStub;

  beforeEach(() => {
    stubUsersFromMockData();
    sortStub = sinon.stub().resolves(fakeDocs);
    sinon.stub(Asset, "find").returns({ sort: sortStub });
  });
  afterEach(() => sinon.restore());

  it("returns the household's saved assets for a member", async () => {
    const res = await getItems(1, 1);
    expect(res).to.have.status(200);
    expect(res.body).to.have.lengthOf(2);
    expect(res.body[0]).to.include({
      id: "a1",
      asset_name: "Vacuum",
      price: 457.52,
      date: "05/18/2026",
      paidBy: "Demo User",
      household_id: 1,
    });
    expect(res.body[1].paidBy).to.equal("Jane Doe, Demo User");
    expect(res.body[1].current_value).to.equal(150);
  });

  it("only queries the requested household, newest first", async () => {
    await getItems(1, 1);
    expect(Asset.find.calledOnceWith({ householdId: 1 })).to.be.true;
    expect(sortStub.calledOnceWith({ createdAt: -1 })).to.be.true;
  });

  it("returns an empty list when the household has no assets", async () => {
    sortStub.resolves([]);
    const res = await getItems(3, 11);
    expect(res).to.have.status(200);
    expect(res.body).to.deep.equal([]);
  });

  it("returns 403 for a non-member and never queries the database", async () => {
    const res = await getItems(1, 4);
    expect(res).to.have.status(403);
    expect(Asset.find.called).to.be.false;
  });

  it("returns 400 when householdId is not a number", async () => {
    const res = await getItems("abc", 1);
    expect(res).to.have.status(400);
    expect(res.body.errors).to.have.property("householdId");
    expect(Asset.find.called).to.be.false;
  });

  it("returns 400 when memberId is missing", async () => {
    const res = await chai.request(app).get("/api/households/1/assets");
    expect(res).to.have.status(400);
    expect(res.body.errors).to.have.property("memberId");
  });

  it("does not return a list when the database fails", async () => {
    sortStub.rejects(new Error("db down"));
    const res = await getItems(1, 1);
    expect(res).to.have.status(502);
  });
});