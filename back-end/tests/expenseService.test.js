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

const householdMembers = [
  { memberId: 1, firstName: "Ava", lastName: "Payer" },
  { memberId: 2, firstName: "Ben", lastName: "Roommate" },
  { memberId: 3, firstName: "Cam", lastName: "Roommate" },
];

const makeExpenseModel = () => ({
  create: sinon.stub().callsFake(async (expense) => ({
    _id: makeId("507f1f77bcf86cd799439011"),
    ...expense,
  })),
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

  it("creates splits only for specifically selected roommates", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        description: "Monthly service",
        amount: 90,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [2, 3],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(ExpenseModel.create.calledWithMatch({
      kind: "one-time",
      splits: [
        { memberId: 2, amount: 45 },
        { memberId: 3, amount: 45 },
      ],
    })).to.equal(true);

    expect(result.expense.splits).to.deep.equal([
      { memberId: 2, amount: 45 },
      { memberId: 3, amount: 45 },
    ]);
  });

  it("allocates rounding cents exactly across selected roommates", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Groceries",
        amount: 10,
        expenseType: "other",
        recipientMode: "specific",
        recipientMemberIds: [1, 2, 3],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result.expense.splits).to.deep.equal([
      { memberId: 1, amount: 3.34 },
      { memberId: 2, amount: 3.33 },
      { memberId: 3, amount: 3.33 },
    ]);
  });

  it("rejects a selected roommate outside the household", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        amount: 70,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [2, 99],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result).to.deep.equal({
      status: 400,
      error: "Choose one or more valid household roommates for this expense",
    });
    expect(ExpenseModel.create.called).to.equal(false);
  });

  it("rejects duplicate selected roommates", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        amount: 70,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [2, 2],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result.status).to.equal(400);
    expect(ExpenseModel.create.called).to.equal(false);
  });

  it("rejects an empty specific-roommate selection", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        amount: 70,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result.status).to.equal(400);
    expect(ExpenseModel.create.called).to.equal(false);
  });

  it("prevents a roommate excluded from splits from settling", async () => {
    const expense = {
      _id: makeId("507f1f77bcf86cd799439011"),
      householdId: 1,
      amount: 90,
      paidByMemberIds: [1],
      splits: [
        { memberId: 1, amount: 45 },
        { memberId: 2, amount: 45 },
      ],
    };

    const findOneAndUpdate = sinon.stub();
    const ExpenseModel = {
      findOne: sinon.stub().returns({
        lean: sinon.stub().resolves(expense),
      }),
      findOneAndUpdate,
    };

    const UserModel = makeUserModel(householdMembers);

    const result = await settleExpense(
      1,
      "507f1f77bcf86cd799439011",
      3,
      { ExpenseModel, UserModel },
    );

    expect(result).to.deep.equal({
      status: 403,
      error: "You are not responsible for this expense",
    });
    expect(findOneAndUpdate.called).to.equal(false);
  });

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
    const ExpenseModel = {
      create: sinon.stub().resolves(createdExpense),
    };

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

  it("creates exact custom percentage splits for selected roommates", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        amount: 100,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [1, 2, 3],
        splitMode: "custom",
        recipientPercentages: [
          { memberId: 1, percentage: "50" },
          { memberId: 2, percentage: "30" },
          { memberId: 3, percentage: "20" },
        ],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result.expense.splits).to.deep.equal([
      { memberId: 1, amount: 50 },
      { memberId: 2, amount: 30 },
      { memberId: 3, amount: 20 },
    ]);
  });

  it("allocates custom percentage rounding cents deterministically", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Utilities",
        amount: 10,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [1, 2, 3],
        splitMode: "custom",
        recipientPercentages: [
          { memberId: 1, percentage: "33.33" },
          { memberId: 2, percentage: "33.33" },
          { memberId: 3, percentage: "33.34" },
        ],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result.expense.splits).to.deep.equal([
      { memberId: 1, amount: 3.33 },
      { memberId: 2, amount: 3.33 },
      { memberId: 3, amount: 3.34 },
    ]);
  });

  it("rejects custom percentages that do not total 100 percent", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        amount: 100,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [1, 2],
        splitMode: "custom",
        recipientPercentages: [
          { memberId: 1, percentage: "60" },
          { memberId: 2, percentage: "30" },
        ],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result).to.deep.equal({
      status: 400,
      error: "Custom percentages must total exactly 100%",
    });
    expect(ExpenseModel.create.called).to.equal(false);
  });

  it("rejects a custom split containing a roommate outside the household", async () => {
    const ExpenseModel = makeExpenseModel();
    const UserModel = makeUserModel(householdMembers);

    const result = await createHouseholdExpense(
      1,
      {
        name: "Internet",
        amount: 100,
        expenseType: "one-time",
        recipientMode: "specific",
        recipientMemberIds: [1, 99],
        splitMode: "custom",
        recipientPercentages: [
          { memberId: 1, percentage: "50" },
          { memberId: 99, percentage: "50" },
        ],
      },
      1,
      { ExpenseModel, UserModel },
    );

    expect(result).to.deep.equal({
      status: 400,
      error: "Choose one or more valid household roommates for this expense",
    });
    expect(ExpenseModel.create.called).to.equal(false);
  });
});