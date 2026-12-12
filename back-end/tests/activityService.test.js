const chai = require("chai");
const sinon = require("sinon");

const expect = chai.expect;
const { getHouseholdActivity } = require("../services/activityService");

const makeUserModel = (users) => {
  const lean = sinon.stub().resolves(users);
  const select = sinon.stub().returns({ lean });
  const find = sinon.stub().returns({ select });

  return {
    find,
    select,
    lean,
  };
};

const makeExpenseModel = (expenses) => {
  const lean = sinon.stub().resolves(expenses);
  const sort = sinon.stub().returns({ lean });
  const find = sinon.stub().returns({ sort });

  return {
    find,
    sort,
    lean,
  };
};

const makeAssetModel = (assets = []) => {
  const lean = sinon.stub().resolves(assets);
  const find = sinon.stub().returns({ lean });

  return { find, lean };
};

const makePaymentModel = (payments = []) => {
  const lean = sinon.stub().resolves(payments);
  const sort = sinon.stub().returns({ lean });
  const find = sinon.stub().returns({ sort });

  return { find, sort, lean };
};

describe("getHouseholdActivity", () => {
  it("loads only the requested household's members and expenses", async () => {
    const UserModel = makeUserModel([
      {
        memberId: 1,
        firstName: "Demo",
        lastName: "User",
      },
    ]);
    const ExpenseModel = makeExpenseModel([
      {
        _id: "expense-1",
        householdId: 1,
        name: "Groceries",
        amount: 85.5,
        kind: "one-time",
        paidByMemberIds: [1],
        createdAt: new Date("2026-11-07T12:00:00.000Z"),
      },
    ]);

    const result = await getHouseholdActivity(1, UserModel, ExpenseModel, makeAssetModel(), makePaymentModel());

    sinon.assert.calledWithExactly(UserModel.find, {
      householdIds: 1,
    });
    sinon.assert.calledWithExactly(
      UserModel.select,
      "memberId firstName lastName",
    );
    sinon.assert.calledWithExactly(ExpenseModel.find, {
      householdId: 1,
    });
    sinon.assert.calledWithExactly(ExpenseModel.sort, {
      createdAt: -1,
    });

    expect(result).to.deep.equal({
      members: [
        {
          id: 1,
          first_name: "Demo",
          last_name: "User",
        },
      ],
      activity: [
        {
          id: "expense-1",
          household_id: 1,
          paid_by: 1,
          date: "2026-11-07",
          type: "expense",
          name: "Groceries",
          amount: 85.5,
        },
      ],
    });
  });

  it("maps recurring expense charges to bill activity", async () => {
    const UserModel = makeUserModel([]);
    const ExpenseModel = makeExpenseModel([
      {
        _id: "expense-2",
        householdId: 1,
        name: "Electricity",
        amount: 120,
        kind: "recurring",
        paidByMemberIds: [2],
        createdAt: new Date("2026-11-03T12:00:00.000Z"),
      },
    ]);

    const result = await getHouseholdActivity(1, UserModel, ExpenseModel, makeAssetModel(), makePaymentModel());

    expect(result.activity).to.deep.equal([
      {
        id: "expense-2",
        household_id: 1,
        paid_by: 2,
        date: "2026-11-03",
        type: "bill",
        name: "Electricity",
        amount: 120,
      },
    ]);
  });

  it("never returns member passwords, password hashes, or email addresses", async () => {
    const UserModel = makeUserModel([
      {
        memberId: 1,
        firstName: "Demo",
        lastName: "User",
        email: "demo@splitlease.com",
        password: "not-for-clients",
        passwordHash: "bcrypt-hash-not-for-clients",
      },
    ]);
    const ExpenseModel = makeExpenseModel([]);

    const result = await getHouseholdActivity(1, UserModel, ExpenseModel, makeAssetModel(), makePaymentModel());

    expect(result.members).to.deep.equal([
      {
        id: 1,
        first_name: "Demo",
        last_name: "User",
      },
    ]);

    expect(result.members[0]).to.not.have.property("email");
    expect(result.members[0]).to.not.have.property("password");
    expect(result.members[0]).to.not.have.property("passwordHash");
  });

  it("returns empty activity data when the database finds no matching records", async () => {
    const UserModel = makeUserModel([]);
    const ExpenseModel = makeExpenseModel([]);

    const result = await getHouseholdActivity(99, UserModel, ExpenseModel, makeAssetModel(), makePaymentModel());

    expect(result).to.deep.equal({
      members: [],
      activity: [],
    });
  });
    it("includes the household's purchases, matched to the member who paid", async () => {
    const UserModel = makeUserModel([
      { memberId: 2, firstName: "Demo", lastName: "User" },
      { memberId: 4, firstName: "Jane", lastName: "Doe" },
    ]);
    const AssetModel = makeAssetModel([
      { _id: "asset-1", householdId: 1, name: "Couch", price: 300, datePurchased: "12/05/2026", paidBy: ["Jane Doe"], ownerId: null },
    ]);

    const result = await getHouseholdActivity(1, UserModel, makeExpenseModel([]), AssetModel, makePaymentModel());

    sinon.assert.calledWithExactly(AssetModel.find, { householdId: 1 });
    expect(result.activity).to.deep.equal([
      { id: "asset-1", household_id: 1, paid_by: 4, date: "2026-12-05", type: "purchase", name: "Couch", amount: 300 },
    ]);
  });

  it("falls back to the owner and the saved time when a purchase's payer or date cannot be read", async () => {
    const AssetModel = makeAssetModel([
      { _id: "asset-2", householdId: 1, name: "Lamp", price: 40, datePurchased: "not a date", paidBy: ["Someone Else"], ownerId: 7, createdAt: new Date("2026-11-20T12:00:00.000Z") },
    ]);

    const result = await getHouseholdActivity(1, makeUserModel([]), makeExpenseModel([]), AssetModel, makePaymentModel());

    expect(result.activity[0].paid_by).to.equal(7);
    expect(result.activity[0].date).to.equal("2026-11-20");
  });

  it("includes settled payments with who paid and who was paid", async () => {
    const UserModel = makeUserModel([
      { memberId: 2, firstName: "Demo", lastName: "User" },
      { memberId: 4, firstName: "Jane", lastName: "Doe" },
    ]);
    const PaymentModel = makePaymentModel([
      { _id: "payment-1", householdId: 1, fromMemberId: 4, toMemberId: 2, amount: 50, settledAt: new Date("2026-12-10T15:00:00.000Z") },
    ]);

    const result = await getHouseholdActivity(1, UserModel, makeExpenseModel([]), makeAssetModel(), PaymentModel);

    sinon.assert.calledWithExactly(PaymentModel.find, { householdId: 1 });
    expect(result.activity).to.deep.equal([
      { id: "payment-1", household_id: 1, paid_by: 4, paid_to: 2, date: "2026-12-10", type: "payment", name: "Payment to Demo", amount: 50 },
    ]);
  });

  it("names a payment 'Settle-up payment' when the person paid is not in the household", async () => {
    const PaymentModel = makePaymentModel([
      { _id: "payment-2", householdId: 1, fromMemberId: 4, toMemberId: 9, amount: 20, settledAt: new Date("2026-12-10T15:00:00.000Z") },
    ]);

    const result = await getHouseholdActivity(1, makeUserModel([]), makeExpenseModel([]), makeAssetModel(), PaymentModel);

    expect(result.activity[0].name).to.equal("Settle-up payment");
  });

  it("returns expenses, purchases and payments as one list, newest first", async () => {
    const ExpenseModel = makeExpenseModel([
      { _id: "e", householdId: 1, name: "Rent", amount: 2500, kind: "one-time", paidByMemberIds: [2], createdAt: new Date("2026-12-01T12:00:00.000Z") },
    ]);
    const AssetModel = makeAssetModel([
      { _id: "a", householdId: 1, name: "Couch", price: 300, datePurchased: "12/05/2026", paidBy: ["Demo"] },
    ]);
    const PaymentModel = makePaymentModel([
      { _id: "p", householdId: 1, fromMemberId: 4, toMemberId: 2, amount: 50, settledAt: new Date("2026-12-10T12:00:00.000Z") },
    ]);

    const result = await getHouseholdActivity(
      1,
      makeUserModel([{ memberId: 2, firstName: "Demo", lastName: "User" }]),
      ExpenseModel,
      AssetModel,
      PaymentModel,
    );

    expect(result.activity.map((a) => a.type)).to.deep.equal(["payment", "purchase", "expense"]);
  });  
    it("still lists a purchase that has no date, payer or owner saved", async () => {
    const AssetModel = makeAssetModel([
      { _id: "asset-3", householdId: 1, name: "Rug", price: 60, createdAt: new Date("2026-12-02T12:00:00.000Z") },
    ]);

    const result = await getHouseholdActivity(1, makeUserModel([]), makeExpenseModel([]), AssetModel, makePaymentModel());

    expect(result.activity[0]).to.include({ paid_by: null, date: "2026-12-02", type: "purchase" });
  });
});