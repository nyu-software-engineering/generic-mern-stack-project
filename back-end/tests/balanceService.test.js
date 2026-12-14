const { expect } = require("chai");

const {
  loadHouseholdBalances,
  buildDebts,
} = require("../services/balanceService");

const makeModels = ({ members, expenses = [], payments = [] }) => ({
  UserModel: {
    find: () => ({
      sort: () => ({
        lean: async () => members,
      }),
    }),
  },

  ExpenseModel: {
    find: () => ({
      lean: async () => expenses,
    }),
  },

  PaymentModel: {
    find: () => ({
      sort: () => ({
        lean: async () => payments,
      }),
    }),
  },
});

describe("balanceService", () => {
  const members = [
    { memberId: 1, firstName: "Ava", lastName: "Payer" },
    { memberId: 2, firstName: "Ben", lastName: "Roommate" },
    { memberId: 3, firstName: "Cam", lastName: "Roommate" },
  ];

  it("splits a saved expense evenly and credits its payer", async () => {
    const result = await loadHouseholdBalances(
      1,
      1,
      makeModels({
        members,
        expenses: [
          {
            householdId: 1,
            amount: 10,
            paidByMemberIds: [1],
            splits: [],
          },
        ],
      }),
    );

    expect(result.balances).to.deep.equal([
      { memberId: 1, name: "Ava Payer", owes: -6.66 },
      { memberId: 2, name: "Ben Roommate", owes: 3.33 },
      { memberId: 3, name: "Cam Roommate", owes: 3.33 },
    ]);
  });

  it("uses complete explicit saved splits instead of equal shares", async () => {
    const result = await loadHouseholdBalances(
      1,
      1,
      makeModels({
        members,
        expenses: [
          {
            householdId: 1,
            amount: 30,
            paidByMemberIds: [1],
            splits: [
              { memberId: 1, amount: 5 },
              { memberId: 2, amount: 10 },
              { memberId: 3, amount: 15 },
            ],
          },
        ],
      }),
    );

    expect(result.balances.map((balance) => balance.owes)).to.deep.equal([
      -25,
      10,
      15,
    ]);
  });

  it("applies saved payments after expenses", async () => {
    const result = await loadHouseholdBalances(
      1,
      1,
      makeModels({
        members,
        expenses: [
          {
            householdId: 1,
            amount: 30,
            paidByMemberIds: [1],
            splits: [],
          },
        ],
        payments: [
          {
            householdId: 1,
            fromMemberId: 2,
            toMemberId: 1,
            amount: 10,
          },
        ],
      }),
    );

    expect(result.balances.map((balance) => balance.owes)).to.deep.equal([
      -10,
      0,
      10,
    ]);
  });

  it("rejects a logged-in user outside the household", async () => {
    const result = await loadHouseholdBalances(
      1,
      99,
      makeModels({ members }),
    );

    expect(result).to.deep.equal({
      status: 403,
      error: "You are not a member of this household",
    });
  });

  it("matches debtors with creditors.", () => {
    const debts = buildDebts([
      { memberId: 1, name: "Ava", owes: -15 },
      { memberId: 2, name: "Ben", owes: 10 },
      { memberId: 3, name: "Cam", owes: 5 },
    ]);

    expect(debts).to.deep.equal([
      {
        fromMemberId: 2,
        fromName: "Ben",
        toMemberId: 1,
        toName: "Ava",
        amount: 10,
      },
      {
        fromMemberId: 3,
        fromName: "Cam",
        toMemberId: 1,
        toName: "Ava",
        amount: 5,
      },
    ]);
  });
  it("returns zero balances when there are no saved expenses or payments", async () => {
    const result = await loadHouseholdBalances(1, 1, makeModels({ members }));

    expect(result.balances.map(({ owes }) => owes)).to.deep.equal([0, 0, 0]);
    expect(buildDebts(result.balances)).to.deep.equal([]);
  });

    it("rejects a payment whose recipient is outside the household", async () => {
    const result = await loadHouseholdBalances(1, 1, makeModels({
        members,
        payments: [{ fromMemberId: 2, toMemberId: 99, amount: 5 }],
    }));

    expect(result).to.deep.equal({
        status: 409,
        error: "A saved payment cannot be matched to this household's members",
    });
    });

    it("rejects a saved split that does not account for the full expense", async () => {
    const result = await loadHouseholdBalances(1, 1, makeModels({
        members,
        expenses: [{
        amount: 30,
        paidByMemberIds: [1],
        splits: [{ memberId: 2, amount: 10 }],
        }],
    }));

    expect(result).to.deep.equal({
        status: 409,
        error: "A saved expense cannot be matched to this household's members",
    });
  });

  it("uses custom saved splits in balances and debts", async () => {
    const result = await loadHouseholdBalances(
      1,
      1,
      makeModels({
        members,
        expenses: [
          {
            householdId: 1,
            amount: 100,
            paidByMemberIds: [1],
            splits: [
              { memberId: 1, amount: 50 },
              { memberId: 2, amount: 30 },
              { memberId: 3, amount: 20 },
            ],
          },
        ],
      }),
    );

    expect(result.balances).to.deep.equal([
      { memberId: 1, name: "Ava Payer", owes: -50 },
      { memberId: 2, name: "Ben Roommate", owes: 30 },
      { memberId: 3, name: "Cam Roommate", owes: 20 },
    ]);

    expect(buildDebts(result.balances)).to.deep.equal([
      {
        fromMemberId: 2,
        fromName: "Ben Roommate",
        toMemberId: 1,
        toName: "Ava Payer",
        amount: 30,
      },
      {
        fromMemberId: 3,
        fromName: "Cam Roommate",
        toMemberId: 1,
        toName: "Ava Payer",
        amount: 20,
      },
    ]);
  });
});