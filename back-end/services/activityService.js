const User = require("../models/User");
const Expense = require("../models/Expense");
const Asset = require("../models/Asset");
const Payment = require("../models/Payment");


const toMemberDto = (user) => ({
  id: user.memberId,
  first_name: user.firstName,
  last_name: user.lastName,
});

const toDateString = (value) => new Date(value).toISOString().slice(0, 10);

const toActivityDto = (expense) => ({
  id: String(expense._id),
  household_id: expense.householdId,
  paid_by: expense.paidByMemberIds[0],
  date: new Date(expense.createdAt).toISOString().slice(0, 10),
  type: expense.kind === "recurring" ? "bill" : "expense",
  name: expense.name,
  amount: expense.amount,
});

const purchaseDate = (asset) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(asset.datePurchased || "");
  return match ? `${match[3]}-${match[1]}-${match[2]}` : toDateString(asset.createdAt);
};

const findMemberId = (members, name) => {
  const wanted = String(name || "").trim().toLowerCase();
  const member = members.find(
    (m) =>
      m.firstName.toLowerCase() === wanted ||
      `${m.firstName} ${m.lastName}`.trim().toLowerCase() === wanted,
  );
  return member ? member.memberId : null;
};

const toPurchaseDto = (asset, members) => ({
  id: String(asset._id),
  household_id: asset.householdId,
  paid_by: findMemberId(members, asset.paidBy?.[0]) ?? asset.ownerId ?? null,
  date: purchaseDate(asset),
  type: "purchase",
  name: asset.name,
  amount: asset.price,
});

const toPaymentDto = (payment, members) => {
  const payee = members.find((m) => m.memberId === payment.toMemberId);
  return {
    id: String(payment._id),
    household_id: payment.householdId,
    paid_by: payment.fromMemberId,
    paid_to: payment.toMemberId,
    date: toDateString(payment.settledAt),
    type: "payment",
    name: payee ? `Payment to ${payee.firstName}` : "Settle-up payment",
    amount: payment.amount,
  };
};

const getHouseholdActivity = async (
  householdId,
  UserModel = User,
  ExpenseModel = Expense,
  AssetModel = Asset,
  PaymentModel = Payment,
) => {
  const normalizedHouseholdId = Number(householdId);

  const [members, expenses, assets, payments] = await Promise.all([
    UserModel.find({ householdIds: normalizedHouseholdId })
      .select("memberId firstName lastName")
      .lean(),
    ExpenseModel.find({ householdId: normalizedHouseholdId })
      .sort({ createdAt: -1 })
      .lean(),
    AssetModel.find({ householdId: normalizedHouseholdId }).lean(),
    PaymentModel.find({ householdId: normalizedHouseholdId }).sort({ settledAt: -1 }).lean(),
  ]);

  const activity = [
    ...expenses.map(toActivityDto),
    ...assets.map((asset) => toPurchaseDto(asset, members)),
    ...payments.map((payment) => toPaymentDto(payment, members)),
  ].sort((a, b) => b.date.localeCompare(a.date));


  return {
    members: members.map(toMemberDto),
    activity
  };
};

module.exports = {
  getHouseholdActivity,
};