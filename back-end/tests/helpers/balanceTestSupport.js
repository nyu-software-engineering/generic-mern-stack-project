const jwt = require("jsonwebtoken");
const sinon = require("sinon");
const User = require("../../models/User");
const Expense = require("../../models/Expense");
const Payment = require("../../models/Payment");

const members = [
  { memberId: 1, firstName: "Demo", lastName: "User", householdIds: [1, 2, 3] },
  { memberId: 2, firstName: "Jane", lastName: "Doe", householdIds: [1, 2, 3] },
  { memberId: 3, firstName: "Nollie", lastName: "Beckley", householdIds: [1, 2, 3] },
];

const expenses = [
  { householdId: 1, amount: 120, paidByMemberIds: [1], splits: [] },
  { householdId: 2, amount: 30, paidByMemberIds: [1], splits: [] },
  { householdId: 2, amount: 30, paidByMemberIds: [2], splits: [] },
];

const authHeaderFor = (id) => {
  process.env.JWT_SECRET ||= "test-secret";
  const token = jwt.sign({ id }, process.env.JWT_SECRET);
  return { Authorization: `Bearer ${token}` };
};

const stubBalanceModels = (payments = []) => {
  sinon.stub(User, "find").callsFake(({ householdIds }) => ({
    sort: () => ({
      lean: async () => members.filter((member) =>
        member.householdIds.includes(householdIds)),
    }),
  }));

  sinon.stub(Expense, "find").callsFake(({ householdId }) => ({
    lean: async () => expenses.filter((expense) => expense.householdId === householdId),
  }));

  sinon.stub(Payment, "find").callsFake(({ householdId }) => ({
    sort: () => ({
      lean: async () => payments.filter((payment) => payment.householdId === householdId),
    }),
  }));
};

module.exports = { authHeaderFor, sinon, stubBalanceModels };