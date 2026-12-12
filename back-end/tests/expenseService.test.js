const { expect } = require("chai");
const sinon = require("sinon");

const {
  createHouseholdExpense,
  listHouseholdExpenses,
  settleExpense,
} = require("../services/expenseService");

const makeId = (value) => ({
  toString: () => value,
});

const makeUserModel = (members) => ({
  find: sinon.stub().returns({
    select: sinon.stub().returns({
      sort: sinon.stub().returns({
        lean: sinon.stub().resolves(members),
      }),
    }),
  }),
});

describe("expenseService", () => {
  const members = [
      { memberId: 1, firstName: "Ava", lastName: "Payer" },
      { memberId: 2, firstName: "Ben", lastName: "Roommate" },
      { memberId: 3, firstName: "Cam", lastName: "Roommate" },
  ];

  it("creates and returns an Atlas-backed one-time expense", async () => {
    const createdExpense = {
      _id: makeId("507f1f77bcf86cd799439011"),
      householdId: 1,
      name: "Groceries",
      description: "Shared dinner supplies",
      amount: 60,
      kind: "one-time",
      frequency: null,
      paidByMemberIds: [1],
      splits: [
        { memberId: 1, amount: 20 },
        { memberId: 2, amount: 20 },
        { memberId: 3, amount: 20 },
      ],
    };

    const UserModel = makeUserModel(members);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Groceries",
        description: "Shared dinner supplies",
        amount: 60,
        expenseType: "one-time",
        recipientMode: "all",
      },
      1,
      {
        ExpenseModel,
        UserModel,
      },
    );

    expect(ExpenseModel.create.calledWithMatch({
        householdId: 1,
        name: "Groceries",
        amount: 60,
        kind: "one-time",
        paidByMemberIds: [1],
      }),
    ).to.equal(true);

    expect(result.expense).to.include({
      id: "507f1f77bcf86cd799439011",
      householdId: 1,
      name: "Groceries",
      amount: 60,
      kind: "one-time",
    });
  });

  it("loads expenses for only the requested household", async () => {
    const documents = [
      {
        _id: makeId("507f1f77bcf86cd799439011"),
        householdId: 1,
        name: "Internet",
        description: "",
        amount: 70,
        kind: "one-time",
        frequency: null,
        paidByMemberIds: [2],
        splits: [],
      },
    ];

    const lean = sinon.stub().resolves(documents);
    const sort = sinon.stub().returns({ lean });
    const find = sinon.stub().returns({ sort });

    const ExpenseModel = { find };

    const UserModel = makeUserModel(members);

    const result = await listHouseholdExpenses(1, {
      ExpenseModel,
      UserModel,
    });

    expect(find.calledWith({ householdId: 1 })).to.equal(true);
    expect(result.expenses).to.have.length(1);
    expect(result.expenses[0].id).to.equal("507f1f77bcf86cd799439011");
  });

  it("adds a settling member without duplicating them", async () => {
    const updatedExpense = {
      _id: makeId("507f1f77bcf86cd799439011"),
      householdId: 1,
      name: "Internet",
      description: "",
      amount: 70,
      kind: "one-time",
      frequency: null,
      paidByMemberIds: [1, 2],
      splits: [],
    };

    const existingExpense = {
      ...updatedExpense,
      paidByMemberIds: [1],
    };

    const findOne = sinon.stub().returns({
      lean: sinon.stub().resolves(existingExpense),
    });

    const findOneAndUpdate = sinon.stub().returns({
      lean: sinon.stub().resolves(updatedExpense),
    });

    const ExpenseModel = {
      findOne,
      findOneAndUpdate,
    };

    const UserModel = makeUserModel(members);

    const result = await settleExpense(
      1,
      "507f1f77bcf86cd799439011",
      2,
      {
        ExpenseModel,
        UserModel,
      },
    );

    expect(findOneAndUpdate.calledWithMatch(
        {
          _id: "507f1f77bcf86cd799439011",
          householdId: 1,
        },
        {
          $addToSet: { paidByMemberIds: 2 },
        },
      ),
    ).to.equal(true);

    expect(result.expense.paidByMemberIds).to.deep.equal([1, 2]);
  });
});