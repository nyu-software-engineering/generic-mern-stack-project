const chai = require("chai");
const chaiHttp = require("chai-http");
const sinon = require("sinon");
const mongoose = require("mongoose");
const app = require("../app");
const Asset = require("../models/Asset");
const { stubUsersFromMockData } = require("./helpers/mockHouseholdUsers");

const { expect } = chai;
chai.use(chaiHttp);

const MEMBER_ID = 2;
const OUTSIDER_ID = 4;
const missingId = new mongoose.Types.ObjectId().toString();

describe("DELETE /api/assets/:id", () => {
  let savedDocs;
  let assetId;

  beforeEach(async () => {
    stubUsersFromMockData();
    savedDocs = [];
    const findDoc = (id) =>
      savedDocs.find((doc) => doc._id.toString() === String(id)) || null;
    sinon.stub(Asset, "create").callsFake(async (data) => {
      const doc = { _id: new mongoose.Types.ObjectId(), currentValue: null, ...data };
      savedDocs.push(doc);
      return doc;
    });
    sinon.stub(Asset, "findById").callsFake(async (id) => findDoc(id));
    sinon.stub(Asset, "findByIdAndDelete").callsFake(async (id) => {
      const doc = findDoc(id);
      if (doc) savedDocs.splice(savedDocs.indexOf(doc), 1);
      return doc;
    });

  const res = await chai.request(app).post("/api/assets").send({
      name: "Vacuum",
      price: "457.52",
      date: "05/18/2026",
      paidBy: "Demo",
      householdId: 1,
    });
    assetId = res.body.asset.id;
  });
  afterEach(() => sinon.restore());

  const deleteAsset = (id, body) =>
    chai.request(app).delete(`/api/assets/${id}`).send(body);

  it("lets a household member delete an asset from the database", async () => {
    const res = await deleteAsset(assetId, { memberId: MEMBER_ID });
    expect(res).to.have.status(200);
    expect(res.body.status).to.equal("success");
    expect(res.body.deletedId).to.equal(assetId);
    sinon.assert.calledOnceWithExactly(Asset.findByIdAndDelete, assetId);
    expect(savedDocs).to.have.lengthOf(0);
  });

  it("returns 404 for an asset that does not exist", async () => {
    const res = await deleteAsset(missingId, { memberId: MEMBER_ID });
    expect(res).to.have.status(404);
    expect(res.body.message).to.equal("Asset not found.");
    expect(Asset.findByIdAndDelete.called).to.be.false;
  });

  it("returns 403 for someone outside the household and keeps the asset", async () => {
    const res = await deleteAsset(assetId, { memberId: OUTSIDER_ID });
    expect(res).to.have.status(403);
    expect(Asset.findByIdAndDelete.called).to.be.false;
    expect(savedDocs).to.have.lengthOf(1);
  });

  it("returns 400 when the id is not a valid id", async () => {
    const res = await deleteAsset("abc", { memberId: MEMBER_ID });
    expect(res).to.have.status(400);
    expect(Asset.findByIdAndDelete.called).to.be.false;
  });

  it("returns 400 when memberId is missing", async () => {
    const res = await deleteAsset(assetId, {});
    expect(res).to.have.status(400);
    expect(res.body.errors).to.have.property("memberId");
    expect(savedDocs).to.have.lengthOf(1);
  });
});
