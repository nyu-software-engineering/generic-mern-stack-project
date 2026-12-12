const { expect } = require("chai");
const sinon = require("sinon");

const {
  calculateRentSplit,
  getRentSplitMembers,
  getSavedRentSplit,
  loadMembers: loadDatabaseMembers,
  saveRentSplit,
} = require("../services/rentSplitService");

const members = [
  {
    id: 1,
    first_name: "Ana",
    last_name: "Lopez",
    household_ids: [1],
  },
  {
    id: 2,
    first_name: "Ben",
    last_name: "Park",
    household_ids: [1],
  },
  {
    id: 3,
    first_name: "Cleo",
    last_name: "Diaz",
    household_ids: [1],
  },
  {
    id: 4,
    first_name: "Drew",
    last_name: "Kim",
    household_ids: [2],
  },
];

const loadMembers = async () => members;

describe("rentSplitService", () => {
  it("returns only the members in the requested household", async () => {
    const result = await getRentSplitMembers(1, loadMembers);

    expect(result.members).to.deep.equal([
      { id: 1, firstName: "Ana", lastName: "Lopez" },
      { id: 2, firstName: "Ben", lastName: "Park" },
      { id: 3, firstName: "Cleo", lastName: "Diaz" },
    ]);
  });

  it("splits rent evenly between every roommate", async () => {
    const result = await calculateRentSplit(
      1,
      { totalRent: "1200.00" },
      loadMembers,
    );

    expect(result).to.deep.equal({
      householdId: 1,
      totalRent: 1200,
      shares: [
        { memberId: 1, name: "Ana Lopez", amount: 400 },
        { memberId: 2, name: "Ben Park", amount: 400 },
        { memberId: 3, name: "Cleo Diaz", amount: 400 },
      ],
    });
  });

  it("returns the custom unequal rent shares entered for each roommate", async () => {
    const result = await calculateRentSplit(
      1,
      {
        totalRent: "2500.00",
        shares: [
          { memberId: 1, amount: "1000.00" },
          { memberId: 2, amount: "800.00" },
          { memberId: 3, amount: "700.00" },
        ],
      },
      loadMembers,
    );

    expect(result.shares).to.deep.equal([
      { memberId: 1, name: "Ana Lopez", amount: 1000 },
      { memberId: 2, name: "Ben Park", amount: 800 },
      { memberId: 3, name: "Cleo Diaz", amount: 700 },
    ]);
  });

  it("distributes leftover cents when an even split requires rounding", async () => {
    const result = await calculateRentSplit(
      1,
      { totalRent: "10.00" },
      loadMembers,
    );

    expect(result.shares).to.deep.equal([
      { memberId: 1, name: "Ana Lopez", amount: 3.34 },
      { memberId: 2, name: "Ben Park", amount: 3.33 },
      { memberId: 3, name: "Cleo Diaz", amount: 3.33 },
    ]);
  });

  it("rejects custom shares that do not add up to the total rent", async () => {
    const result = await calculateRentSplit(
      1,
      {
        totalRent: "2500.00",
        shares: [
          { memberId: 1, amount: "1000.00" },
          { memberId: 2, amount: "800.00" },
          { memberId: 3, amount: "600.00" },
        ],
      },
      loadMembers,
    );

    expect(result.errors).to.deep.equal({
      shares: "Rent shares must add up to the total rent",
    });
  });

  it("upserts the validated rent split for the household", async () => {
    const findOneAndUpdate = sinon.stub().resolves({});
    const RentSplitModel = { findOneAndUpdate };

    const result = await saveRentSplit(
      1,
      {
        totalRent: "1200.00",
        shares: [
          { memberId: 1, amount: "500.00" },
          { memberId: 2, amount: "400.00" },
          { memberId: 3, amount: "300.00" },
        ],
      },
      loadMembers,
      RentSplitModel,
    );

    expect(findOneAndUpdate.calledOnce).to.equal(true);
    expect(
      findOneAndUpdate.calledWith(
        { householdId: 1 },
        {
          $set: {
            totalRent: 1200,
            shares: [
              { memberId: 1, amount: 500 },
              { memberId: 2, amount: 400 },
              { memberId: 3, amount: 300 },
            ],
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
        },
      ),
    ).to.equal(true);

    expect(result.shares).to.deep.equal([
      { memberId: 1, name: "Ana Lopez", amount: 500 },
      { memberId: 2, name: "Ben Park", amount: 400 },
      { memberId: 3, name: "Cleo Diaz", amount: 300 },
    ]);
  });

  it("does not save an invalid rent split", async () => {
    const findOneAndUpdate = sinon.stub();
    const RentSplitModel = { findOneAndUpdate };

    const result = await saveRentSplit(
      1,
      {
        totalRent: "1200.00",
        shares: [
          { memberId: 1, amount: "500.00" },
          { memberId: 2, amount: "400.00" },
          { memberId: 3, amount: "200.00" },
        ],
      },
      loadMembers,
      RentSplitModel,
    );

    expect(result.errors).to.deep.equal({
      shares: "Rent shares must add up to the total rent",
    });
    expect(findOneAndUpdate.called).to.equal(false);
  });

  it("loads the saved split and resolves its current member names", async () => {
    const lean = sinon.stub().resolves({
      householdId: 1,
      totalRent: 1200,
      shares: [
        { memberId: 1, amount: 500 },
        { memberId: 2, amount: 400 },
        { memberId: 3, amount: 300 },
      ],
    });
    const findOne = sinon.stub().returns({ lean });
    const RentSplitModel = { findOne };

    const result = await getSavedRentSplit(
      1,
      loadMembers,
      RentSplitModel,
    );

    expect(findOne.calledWith({ householdId: 1 })).to.equal(true);
    expect(result).to.deep.equal({
      members: [
        { id: 1, firstName: "Ana", lastName: "Lopez" },
        { id: 2, firstName: "Ben", lastName: "Park" },
        { id: 3, firstName: "Cleo", lastName: "Diaz" },
      ],
      rentSplit: {
        householdId: 1,
        totalRent: 1200,
        shares: [
          { memberId: 1, name: "Ana Lopez", amount: 500 },
          { memberId: 2, name: "Ben Park", amount: 400 },
          { memberId: 3, name: "Cleo Diaz", amount: 300 },
        ],
      },
    });
  });

  it("returns null when the household has no saved rent split", async () => {
    const lean = sinon.stub().resolves(null);
    const findOne = sinon.stub().returns({ lean });
    const RentSplitModel = { findOne };

    const result = await getSavedRentSplit(
      1,
      loadMembers,
      RentSplitModel,
    );

    expect(result.rentSplit).to.equal(null);
  });

  it("loads household members from the User model", async () => {
    const lean = sinon.stub().resolves([
      {
        memberId: 2,
        firstName: "Demo",
        lastName: "User",
        householdIds: [100, 101],
      },
    ]);
    const find = sinon.stub().returns({ lean });
    const UserModel = { find };

    const result = await loadDatabaseMembers(101, UserModel);

    expect(find.calledOnceWith({ householdIds: 101 })).to.equal(true);
    expect(result).to.deep.equal([
      {
        id: 2,
        first_name: "Demo",
        last_name: "User",
        household_ids: [100, 101],
      },
    ]);
  });

  it("returns an empty list when nobody is in the household", async () => {
    const lean = sinon.stub().resolves([]);
    const UserModel = { find: sinon.stub().returns({ lean }) };

    const result = await loadDatabaseMembers(999, UserModel);

    expect(result).to.deep.equal([]);
  });
  
});