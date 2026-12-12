const chai = require("chai");
const chaiHttp = require("chai-http");
const sinon = require("sinon");
const mongoose = require("mongoose");
const Asset = require("../models/Asset");
const { stubUsersFromMockData } = require("./helpers/mockHouseholdUsers");

const { expect } = chai;
chai.use(chaiHttp);

const validEdit = () => ({
  name: "Robot Vacuum",
  price: "300.00",
  date: "03/01/2026",
  paidBy: "Demo, Jane Doe",
  description: "Moved to the hallway closet",
});

const startingAsset = {
  name: "Vacuum",
  price: "457.52",
  date: "05/18/2026",
  paidBy: "Demo",
  householdId: 1,
};
const MEMBER_ID = 1;
const OUTSIDER_ID = 4;
const missingId = new mongoose.Types.ObjectId().toString();

describe("Edit asset routes", () => {
  let app;
  let assetId;
  beforeEach(async () => {
    stubUsersFromMockData();
    
    delete require.cache[require.resolve("../app")];
    delete require.cache[require.resolve("../services/purchase_asset")];
    delete require.cache[require.resolve("../services/edit_asset")];
    delete require.cache[require.resolve("../mock-data/assets.json")];
    app = require("../app");

  const savedDocs = [];
  const findDoc = (id) =>
      savedDocs.find((doc) => doc._id.toString() === String(id)) || null;
    sinon.stub(Asset, "create").callsFake(async (data) => {
      const doc = { _id: new mongoose.Types.ObjectId(), currentValue: null, ...data };
      savedDocs.push(doc);
      return doc;
    });
    sinon.stub(Asset, "findById").callsFake(async (id) => findDoc(id));
    sinon.stub(Asset, "findByIdAndUpdate").callsFake(async (id, changes) => {
      const doc = findDoc(id);
      if (doc) Object.assign(doc, changes);
      return doc;
    });

    const res = await chai.request(app).post("/api/assets").send(startingAsset);
    assetId = res.body.asset.id;
  });
  afterEach(() => sinon.restore());

  const getAsset = (id, memberId = MEMBER_ID) =>
    chai.request(app).get(`/api/assets/${id}`).query({ memberId });
  const putAsset = (id, body, memberId = MEMBER_ID) =>
    chai.request(app).put(`/api/assets/${id}`).send({ memberId, ...body });


  describe("GET /api/assets/:id", () => {
    it("returns the asset so the edit form can be pre-filled", async () => {
      const res = await getAsset(assetId);
      expect(res).to.have.status(200);
      expect(res.body).to.include({
        id: assetId,
        asset_name: "Vacuum",
        price: 457.52,
        date: "05/18/2026",
      });
    });

    it("responds 404 for an asset that does not exist", async () => {
      const res = await getAsset(missingId);
      expect(res).to.have.status(404);
      expect(res.body.message).to.equal("Asset not found.");
    });
  });

  it("responds 403 to someone outside the household", async () => {
      const res = await getAsset(assetId, OUTSIDER_ID);
      expect(res).to.have.status(403);
    });

  describe("PUT /api/assets/:id with a valid edit", () => {
    it("updates the asset and responds 200", async () => {
      const res = await putAsset(assetId, validEdit());
      expect(res).to.have.status(200);
      expect(res.body.status).to.equal("success");
      expect(res.body.asset).to.include({
        id: assetId,
        asset_name: "Robot Vacuum",
        price: 300,
        date: "03/01/2026",
        paidBy: "Demo User, Jane Doe",
        description: "Moved to the hallway closet",
      });
    });

    it("saves the edit so the next GET returns the new values", async () => {
      await putAsset(assetId, validEdit());
      const res = await getAsset(assetId);
      expect(res.body.asset_name).to.equal("Robot Vacuum");
    });

    it("allows the description to be cleared", async () => {
      const res = await putAsset(assetId, { ...validEdit(), description: "" });
      expect(res).to.have.status(200);
      expect(res.body.asset.description).to.equal("");
    });

    it("saves a new current value to the database", async () => {
      const res = await putAsset(assetId, { ...validEdit(), value: "120.50" });
      expect(res).to.have.status(200);
      expect(res.body.asset.current_value).to.equal(120.5);
      sinon.assert.calledWithMatch(Asset.findByIdAndUpdate, assetId, { currentValue: 120.5 });

      const after = await getAsset(assetId);
      expect(after.body.current_value).to.equal(120.5);
    });

    it("keeps the current value when the value is left blank", async () => {
      await putAsset(assetId, { ...validEdit(), value: "120.50" });
      const res = await putAsset(assetId, { ...validEdit(), value: "" });
      expect(res).to.have.status(200);
      expect(res.body.asset.current_value).to.equal(120.5);
    });

    it("accepts a current value of 0", async () => {
      const res = await putAsset(assetId, { ...validEdit(), value: "0" });
      expect(res).to.have.status(200);
      expect(res.body.asset.current_value).to.equal(0);
    });
  });

  describe("PUT /api/assets/:id with invalid input", () => {
    const cases = [
      ["name", "", "Asset name is required."],
      ["price", "abc", "Price must be a number."],
      ["price", "-5", "Price cannot be negative."],
      ["date", "13/01/2024", "Month must be between 01 and 12."],
      ["paidBy", "Zed", "Not a household member: Zed."],
      [
        "description",
        "a".repeat(201),
        "Description cannot exceed 200 characters.",
      ],
      ["value", "-1", "Value cannot be negative."],
      ["value", "abc", "Value must be a number with at most two decimals."],
      ["value", "1.234", "Value must be a number with at most two decimals."],
    ];

    cases.forEach(([field, value, message]) => {
      it(`rejects ${field} = "${value.slice(0, 20)}"`, async () => {
        const res = await putAsset(assetId, { ...validEdit(), [field]: value });
        expect(res).to.have.status(400);
        expect(res.body.errors).to.deep.equal({ [field]: message });
      });
    });

    it("rejects a payer from a different household", async () => {
      const res = await putAsset(assetId, { ...validEdit(), paidBy: "John Doe" });
      expect(res).to.have.status(400);
      expect(res.body.errors.paidBy).to.equal("Not a household member: John Doe.");
    });

    it("leaves the asset unchanged when the edit is rejected", async () => {
      await putAsset(assetId, { ...validEdit(), price: "abc" });
      const res = await getAsset(assetId);
      expect(res.body.asset_name).to.equal("Vacuum");
      expect(res.body.price).to.equal(457.52);
    });
  });

  describe("PUT /api/assets/:id for someone outside the household", () => {
    it("responds 403 and does not save", async () => {
      const res = await putAsset(assetId, validEdit(), OUTSIDER_ID);
      expect(res).to.have.status(403);
      expect(Asset.findByIdAndUpdate.called).to.be.false;
    });
  });

  describe("PUT /api/assets/:id for a nonexistent asset", () => {
    it("responds 404", async () => {
      const res = await putAsset(missingId, validEdit());
      expect(res).to.have.status(404);
      expect(res.body).to.deep.equal({
        status: "error",
        message: "Asset not found.",
      });
    });

    it("responds 404 even when the edit is also invalid", async () => {
      const res = await putAsset(missingId, { name: "" });
      expect(res).to.have.status(404);
    });

    it("responds 400 when the id is not a valid id", async () => {
      const res = await putAsset("abc", validEdit());
      expect(res).to.have.status(400);
    });
  });
});