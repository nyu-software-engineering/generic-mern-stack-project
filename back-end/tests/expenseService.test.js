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

describe("expenseService", () => {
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
      splits: [],
    };

    const ExpenseModel = {
      create: sinon.stub().resolves(createdExpense),
    };

    const result = await createHouseholdExpense(
      1,
      {
        name: "Groceries",
        description: "Shared dinner supplies",
        amount: 60,
        payerId: 1,
      },
      ExpenseModel,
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

    const result = await listHouseholdExpenses(1, ExpenseModel);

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

    const lean = sinon.stub().resolves(updatedExpense);
    const findOneAndUpdate = sinon.stub().returns({ lean });
    const ExpenseModel = { findOneAndUpdate };

    const result = await settleExpense(
      1,
      "507f1f77bcf86cd799439011",
      2,
      ExpenseModel,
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