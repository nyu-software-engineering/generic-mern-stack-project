const { expect } = require("chai");
const sinon = require("sinon");

const {
  createRecurringBill,
  listRecurringBills,
  createMonthlyCharges,
} = require("../services/recurringBillService");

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

const makeBill = (overrides = {}) => ({
  _id: makeId("507f1f77bcf86cd799439011"),
  householdId: 1,
  name: "Rent",
  description: "Apartment rent",
  amount: 1200,
  payerId: 1,
  splits: [
    { memberId: 1, amount: 600 },
    { memberId: 2, amount: 600 },
  ],
  frequency: "monthly",
  active: true,
  lastChargedPeriod: null,
  createdAt: new Date("2026-12-01T00:00:00.000Z"),
  updatedAt: new Date("2026-12-01T00:00:00.000Z"),
  save: sinon.stub().resolves(),
  ...overrides,
});

const members = [
  { memberId: 1, firstName: "Ava", lastName: "Payer" },
  { memberId: 2, firstName: "Ben", lastName: "Roommate" },
];

describe("recurringBillService", () => {

  it("copies selected roommate splits into a future monthly charge", async () => {
    const bill = makeBill({
      lastChargedPeriod: "2026-11",
      splits: [
        { memberId: 1, amount: 600 },
        { memberId: 2, amount: 600 },
      ],
    });

    const RecurringBillModel = {
      find: sinon.stub().resolves([bill]),
    };

    const ExpenseModel = {
      findOneAndUpdate: sinon.stub().resolves({}),
    };

    await createMonthlyCharges(
      new Date("2026-12-05T00:00:00.000Z"),
      RecurringBillModel,
      ExpenseModel,
    );

    expect(ExpenseModel.findOneAndUpdate.calledWithMatch(
      {
        recurringBillId: bill._id,
        chargePeriod: "2026-12",
      },
      {
        $setOnInsert: {
          splits: [
            { memberId: 1, amount: 600 },
            { memberId: 2, amount: 600 },
          ],
        },
      },
    )).to.equal(true);
  });

  it("saves a recurring template and creates its current-month charge", async () => {
    const bill = makeBill();
    const RecurringBillModel = {
      create: sinon.stub().resolves(bill),
    };
    const UserModel = makeUserModel([
      { memberId: 1, firstName: "Ava", lastName: "Payer" },
      { memberId: 2, firstName: "Ben", lastName: "Roommate" },
    ]);

    const ExpenseModel = {
      findOneAndUpdate: sinon.stub().resolves({}),
    };

    const result = await createRecurringBill(
      1,
      {
        name: "Rent",
        description: "Apartment rent",
        amount: 1200,
        recipientMode: "specific",
        recipientMemberIds: [1, 2],
      },
      1,
      RecurringBillModel,
      ExpenseModel,
      UserModel,
      new Date("2026-12-05T00:00:00.000Z"),
    );

    expect(RecurringBillModel.create.calledWithMatch({
      householdId: 1,
      name: "Rent",
      amount: 1200,
      payerId: 1,
      frequency: "monthly",
      active: true,
    })).to.equal(true);

    expect(ExpenseModel.findOneAndUpdate.calledWithMatch(
      {
        recurringBillId: bill._id,
        chargePeriod: "2026-12",
      },
      {
        $setOnInsert: {
          householdId: 1,
          name: "Rent",
          amount: 1200,
          paidByMemberIds: [1],
          splits: [
            { memberId: 1, amount: 600 },
            { memberId: 2, amount: 600 },
          ],
          recurringBillId: bill._id,
          chargePeriod: "2026-12",
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      },
    )).to.equal(true);

    expect(bill.lastChargedPeriod).to.equal("2026-12");
    expect(bill.save.calledOnce).to.equal(true);
    expect(result.bill.id).to.equal("507f1f77bcf86cd799439011");
  });

  it("lists only recurring bills from the requested household", async () => {
    const bills = [makeBill()];
    const lean = sinon.stub().resolves(bills);
    const sort = sinon.stub().returns({ lean });
    const find = sinon.stub().returns({ sort });
    const RecurringBillModel = { find };

    const result = await listRecurringBills(1, RecurringBillModel);

    expect(find.calledWith({ householdId: 1 })).to.equal(true);
    expect(sort.calledWith({ createdAt: -1 })).to.equal(true);
    expect(result.bills).to.have.length(1);
    expect(result.bills[0].id).to.equal("507f1f77bcf86cd799439011");
  });

  it("creates this month's charge and records the completed period", async () => {
    const bill = makeBill({ lastChargedPeriod: "2026-11" });
    const RecurringBillModel = {
      find: sinon.stub().resolves([bill]),
    };
    const ExpenseModel = {
      findOneAndUpdate: sinon.stub().resolves({}),
    };

    const result = await createMonthlyCharges(
      new Date("2026-12-05T00:00:00.000Z"),
      RecurringBillModel,
      ExpenseModel,
    );

    expect(result).to.deep.equal({
      period: "2026-12",
      createdForBills: 1,
    });
    expect(bill.lastChargedPeriod).to.equal("2026-12");
    expect(bill.save.calledOnce).to.equal(true);
    expect(ExpenseModel.findOneAndUpdate.calledWithMatch({
      recurringBillId: bill._id,
      chargePeriod: "2026-12",
    })).to.equal(true);
  });

  it("uses the idempotent charge upsert even when the bill was already charged this month", async () => {
    const bill = makeBill({ lastChargedPeriod: "2026-12" });
    const RecurringBillModel = {
      find: sinon.stub().resolves([bill]),
    };
    const ExpenseModel = {
      findOneAndUpdate: sinon.stub().resolves({}),
    };

    await createMonthlyCharges(
      new Date("2026-12-05T00:00:00.000Z"),
      RecurringBillModel,
      ExpenseModel,
    );

    expect(ExpenseModel.findOneAndUpdate.calledOnce).to.equal(true);
    expect(bill.save.called).to.equal(false);
  });

  it("copies custom percentage amounts into the current and future charges", async () => {
    const bill = makeBill({
      splits: [
        { memberId: 1, amount: 720 },
        { memberId: 2, amount: 480 },
      ],
    });

    const RecurringBillModel = {
      create: sinon.stub().resolves(bill),
    };

    const ExpenseModel = {
      findOneAndUpdate: sinon.stub().resolves({}),
    };

    const UserModel = makeUserModel(members);

    await createRecurringBill(
      1,
      {
        name: "Rent",
        amount: 1200,
        recipientMode: "specific",
        recipientMemberIds: [1, 2],
        splitMode: "custom",
        recipientPercentages: [
          { memberId: 1, percentage: "60" },
          { memberId: 2, percentage: "40" },
        ],
      },
      1,
      RecurringBillModel,
      ExpenseModel,
      UserModel,
      new Date("2026-12-05T00:00:00.000Z"),
    );

    expect(RecurringBillModel.create.calledWithMatch({
      splits: [
        { memberId: 1, amount: 720 },
        { memberId: 2, amount: 480 },
      ],
    })).to.equal(true);
  });
});