const Expense = require("../models/Expense");
const User = require("../models/User");
const {
  loadHouseholdMembers,
  resolveRecipientSplits,
  toMemberDto,
} = require("./expenseRecipientService");

const toNumber = (value) => Number(value);

const toExpenseDto = (expense) => {
  const data = expense.toObject ? expense.toObject() : expense;

  return {
    id: data._id.toString(),
    householdId: data.householdId,
    name: data.name,
    description: data.description,
    amount: data.amount,
    kind: data.kind,
    frequency: data.frequency,
    paidByMemberIds: data.paidByMemberIds,
    splits: data.splits,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
};

const createHouseholdExpense = async (
  householdId,
  form,
  payerId,
  {
    ExpenseModel = Expense,
    UserModel = User,
  } = {},
) => {
  const recipients = await resolveRecipientSplits(
    householdId,
    form,
    UserModel,
  );

  if (recipients.error) {
    return recipients;
  }

  const normalizedPayerId = toNumber(payerId);
  const payerBelongsToHousehold = recipients.members.some(
    (member) => member.memberId === normalizedPayerId,
  );

  if (!payerBelongsToHousehold) {
    return {
      status: 403,
      error: "You are not a member of this household",
    };
  }

  const savedExpense = await ExpenseModel.create({
    householdId: toNumber(householdId),
    name: form.name,
    description: form.description || "",
    amount: toNumber(form.amount),
    kind: form.expenseType,
    frequency: null,
    paidByMemberIds: [normalizedPayerId],
    splits: recipients.splits,
  });

  return { expense: toExpenseDto(savedExpense) };
};

const listHouseholdExpenses = async (
  householdId,
  {
    ExpenseModel = Expense,
    UserModel = User,
  } = {},
) => {
  const [expenses, members] = await Promise.all([
    ExpenseModel.find({ householdId: toNumber(householdId) })
      .sort({ createdAt: -1 })
      .lean(),
    loadHouseholdMembers(householdId, UserModel),
  ]);

  return {
    expenses: expenses.map(toExpenseDto),
    members: members.map(toMemberDto),
  };
};

const settleExpense = async (
  householdId,
  expenseId,
  memberId,
  {
    ExpenseModel = Expense,
    UserModel = User,
  } = {},
) => {
  const expense = await ExpenseModel.findOne({
    _id: expenseId,
    householdId: toNumber(householdId),
  }).lean();

  if (!expense) {
    return {
      status: 404,
      error: "Expense not found in this household",
    };
  }

  const members = await loadHouseholdMembers(householdId, UserModel);
  const normalizedMemberId = toNumber(memberId);

  const isHouseholdMember = members.some(
    (member) => member.memberId === normalizedMemberId,
  );

  if (!isHouseholdMember) {
    return {
      status: 403,
      error: "You are not a member of this household",
    };
  }

  const liableMemberIds =
    expense.splits?.length > 0
      ? expense.splits.map((split) => Number(split.memberId))
      : members.map((member) => member.memberId);

  if (!liableMemberIds.includes(normalizedMemberId)) {
    return {
      status: 403,
      error: "You are not responsible for this expense",
    };
  }

  const updatedExpense = await ExpenseModel.findOneAndUpdate(
    {
      _id: expenseId,
      householdId: toNumber(householdId),
    },
    {
      $addToSet: {
        paidByMemberIds: normalizedMemberId,
      },
    },
    {
      new: true,
      runValidators: true,
    },
  ).lean();

  return { expense: toExpenseDto(updatedExpense) };
};

module.exports = {
  createHouseholdExpense,
  listHouseholdExpenses,
  settleExpense,
};