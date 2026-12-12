const chai = require("chai");
const chaiHttp = require("chai-http");
const sinon = require("sinon");
const app = require("../app");
const Asset = require("../models/Asset");
const Expense = require("../models/Expense");
const User = require("../models/User");

const { expect } = chai;
chai.use(chaiHttp);

const ASSET_1_ID = "507f1f77bcf86cd799439011";
const ASSET_2_ID = "507f1f77bcf86cd799439012";
const ASSET_3_ID = "507f1f77bcf86cd799439013";
const MISSING_ASSET_ID = "507f1f77bcf86cd799439099";

const makeId = (value) => ({
  toString: () => value,
});

const makeAsset = (overrides = {}) => ({
  _id: makeId(ASSET_1_ID),
  householdId: 1,
  name: "Couch",
  price: 457.52,
  currentValue: null,
  datePurchased: "05/18/2026",
  ownerId: 1,
  ...overrides,
});

const stubUsers = (users) => {
  const leanStub = sinon.stub().resolves(users);
  const findStub = sinon.stub(User, "find").returns({ lean: leanStub });
  return { findStub, leanStub };
};

const defaultHouseholdUsers = [
  { memberId: 1, householdIds: [1] },
  { memberId: 2, householdIds: [1] },
  { memberId: 3, householdIds: [1] },
  { memberId: 4, householdIds: [1] },
];

describe("POST /api/households/:householdId/move-out", () => {
  let clock;

  beforeEach(() => {
    clock = sinon.useFakeTimers({
      now: new Date("2026-11-27T12:00:00").getTime(),
      toFake: ["Date"],
    });
  });

  afterEach(() => {
    clock.restore();
    sinon.restore();
  });

  it("returns 400 when householdId or memberId is invalid", async () => {
    const res = await chai
      .request(app)
      .post("/api/households/abc/move-out")
      .send({ memberId: 1, keptItemIds: [] });

    expect(res).to.have.status(400);
    expect(res.body).to.have.property(
      "error",
      "householdId and memberId must be numbers."
    );
  });

  it("returns 400 when keptItemIds is not an array", async () => {
    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: "not-an-array" });

    expect(res).to.have.status(400);
    expect(res.body).to.have.property("error", "keptItemIds must be an array.");
  });

  it("returns 400 when keptItemIds contains an invalid MongoDB ID", async () => {
    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: ["not-a-mongo-id"] });

    expect(res).to.have.status(400);
    expect(res.body).to.have.property(
      "error",
      "All keptItemIds must be valid item IDs."
    );
  });

  it("returns 403 when the user is not in the household in MongoDB", async () => {
    const { findStub } = stubUsers([{ memberId: 2, householdIds: [1] }]);
    const deleteStub = sinon.stub(Asset, "deleteMany");

    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [] });

    expect(res).to.have.status(403);
    expect(res.body).to.have.property(
      "error",
      "Only members of this household can complete move-out."
    );
    expect(
      findStub.calledOnceWithExactly({ householdIds: 1 }, "memberId householdIds")
    ).to.equal(true);
    expect(deleteStub.called).to.equal(false);
  });

  it("returns 404 when a kept asset does not exist in MongoDB", async () => {
    stubUsers(defaultHouseholdUsers);
    sinon.stub(Asset, "find").resolves([makeAsset()]);
    const findByIdStub = sinon.stub(Asset, "findById").resolves(null);

    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [MISSING_ASSET_ID] });

    expect(res).to.have.status(404);
    expect(res.body).to.have.property(
      "error",
      `Asset ${MISSING_ASSET_ID} was not found.`
    );
    expect(findByIdStub.calledOnceWithExactly(MISSING_ASSET_ID)).to.equal(true);
  });

  it("returns 403 when selecting an asset from another household and leaves DB unchanged", async () => {
    stubUsers(defaultHouseholdUsers);
    sinon.stub(Asset, "find").resolves([makeAsset()]);
    sinon
      .stub(Asset, "findById")
      .resolves(makeAsset({ _id: makeId(ASSET_3_ID), householdId: 2 }));
    const deleteStub = sinon.stub(Asset, "deleteMany");
    const pullStub = sinon.stub(User, "updateOne");

    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [ASSET_1_ID, ASSET_3_ID] });

    expect(res).to.have.status(403);
    expect(res.body).to.have.property(
      "error",
      "You cannot select items from another household."
    );
    expect(deleteStub.called).to.equal(false);
    expect(pullStub.called).to.equal(false);
  });

  it("reads assets/expenses/users from MongoDB, calculates buyout, deletes kept assets, settles expenses, and removes user",
  async () => {
    const { findStub: userFindStub } = stubUsers(defaultHouseholdUsers);
    const assetFindStub = sinon.stub(Asset, "find").resolves([
      makeAsset({ _id: makeId(ASSET_1_ID), ownerId: 1 }),
      makeAsset({
        _id: makeId(ASSET_2_ID),
        name: "Table",
        price: 400,
        datePurchased: "11/27/2025",
        ownerId: 2,
      }),
    ]);

    // Unpaid expenses: $100 equal split (100/4 = $25) + $30 explicit split = $55
    const expenseFindStub = sinon.stub(Expense, "find").resolves([
      { householdId: 1, amount: 100, paidByMemberIds: [2], splits: [] },
      {
        householdId: 1,
        amount: 80,
        paidByMemberIds: [3],
        splits: [
          { memberId: 1, amount: 30 },
          { memberId: 2, amount: 50 },
        ],
      },
    ]);

    const deleteAssetsStub = sinon.stub(Asset, "deleteMany").resolves();
    const clearOwnerStub = sinon.stub(Asset, "updateMany").resolves();
    const settleExpensesStub = sinon.stub(Expense, "updateMany").resolves();
    const pullUserStub = sinon.stub(User, "updateOne").resolves();

    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [ASSET_1_ID] });

    expect(res).to.have.status(200);
    expect(
      userFindStub.calledOnceWithExactly(
        { householdIds: 1 },
        "memberId householdIds"
      )
    ).to.equal(true);
    expect(assetFindStub.calledOnceWithExactly({ householdId: 1 })).to.equal(
      true
    );
    expect(
      expenseFindStub.calledOnceWithExactly({
        householdId: 1,
        paidByMemberIds: { $ne: 1 },
      })
    ).to.equal(true);

    expect(res.body).to.include({
      householdId: 1,
      memberId: 1,
      existingBalance: 55,
      keptItemsCost: 0,
      leftItemsCredit: 0,
      finalAmount: 55,
      removedFromHousehold: true,
    });
    expect(
      deleteAssetsStub.calledOnceWithExactly({
        _id: { $in: [ASSET_1_ID] },
        householdId: 1,
      })
    ).to.equal(true);
    expect(
      clearOwnerStub.calledOnceWithExactly(
        { householdId: 1, ownerId: 1, _id: { $nin: [ASSET_1_ID] } },
        { $set: { ownerId: null } }
      )
    ).to.equal(true);
    expect(
      settleExpensesStub.calledOnceWithExactly(
        { householdId: 1, paidByMemberIds: { $ne: 1 } },
        { $addToSet: { paidByMemberIds: 1 } }
      )
    ).to.equal(true);
    expect(
      pullUserStub.calledOnceWithExactly(
        { memberId: 1 },
        { $pull: { householdIds: 1 } }
      )
    ).to.equal(true);
  });

  it("credits left-behind owned items and charges kept items owned by other roommates", async () => {
    stubUsers(defaultHouseholdUsers);
    sinon.stub(Asset, "find").resolves([
      // 05/18/2026 -> 6 months @ 12%/yr on $457.52 = $430.07
      makeAsset({ _id: makeId(ASSET_1_ID), ownerId: 1 }),
      // 11/27/2025 -> 12 months @ 12%/yr on $400 = $352.00
      makeAsset({
        _id: makeId(ASSET_2_ID),
        name: "Table",
        price: 400,
        datePurchased: "11/27/2025",
        ownerId: 2,
      }),
    ]);
    sinon
      .stub(Expense, "find")
      .resolves([{ householdId: 1, amount: 100, paidByMemberIds: [2], splits: [] }]);

    sinon.stub(Asset, "deleteMany").resolves();
    sinon.stub(Asset, "updateMany").resolves();
    sinon.stub(Expense, "updateMany").resolves();
    sinon.stub(User, "updateOne").resolves();

    // Member 1 leaves Asset 1 behind ($430.07 credit, $143.36 per remaining 3 roommates)
    // and keeps Asset 2 ($352.00 charge) + $25 unpaid bill -> $25 + $352 - $430.07 = -$53.07
    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [ASSET_2_ID] });

    expect(res).to.have.status(200);
    expect(res.body.existingBalance).to.equal(25);
    expect(res.body.keptItemsCost).to.equal(352);
    expect(res.body.leftItemsCredit).to.equal(430.07);
    expect(res.body.finalAmount).to.equal(-53.07);
    expect(res.body.leftItems[0].perRemainingRoommate).to.equal(143.36);
  });

  it("uses custom currentValue when set and different from original price", async () => {
    stubUsers(defaultHouseholdUsers);
    sinon.stub(Asset, "find").resolves([
      makeAsset({
        _id: makeId(ASSET_2_ID),
        name: "Table",
        price: 400,
        currentValue: 150,
        ownerId: 2,
      }),
    ]);
    sinon.stub(Expense, "find").resolves([]);
    sinon.stub(Asset, "deleteMany").resolves();
    sinon.stub(Asset, "updateMany").resolves();
    sinon.stub(Expense, "updateMany").resolves();
    sinon.stub(User, "updateOne").resolves();

    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [ASSET_2_ID] });

    expect(res).to.have.status(200);
    expect(res.body.keptItemsCost).to.equal(150);
    expect(res.body.finalAmount).to.equal(150);
  });

  it("returns 500 if a database error occurs", async () => {
    sinon.stub(User, "find").returns({
      lean: sinon.stub().rejects(new Error("DB error")),
    });

    const res = await chai
      .request(app)
      .post("/api/households/1/move-out")
      .send({ memberId: 1, keptItemIds: [] });

    expect(res).to.have.status(500);
    expect(res.body).to.have.property(
      "error",
      "Failed to complete move-out protocol."
    );
  });
});