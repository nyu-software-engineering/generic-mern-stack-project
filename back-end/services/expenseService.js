const Expense = require("../models/Expense");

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
  { name, description, amount, payerId },
  ExpenseModel = Expense,
) => {
  const savedExpense = await ExpenseModel.create({
    householdId: toNumber(householdId),
    name,
    description: description || "",
    amount: toNumber(amount),
    kind: "one-time",
    frequency: null,
    paidByMemberIds: [toNumber(payerId)],
    splits: [],
  });

  return { expense: toExpenseDto(savedExpense) };
};

const listHouseholdExpenses = async (
  householdId,
  ExpenseModel = Expense,
) => {
  const expenses = await ExpenseModel.find({
    householdId: toNumber(householdId),
  })
    .sort({ createdAt: -1 })
    .lean();

  return {
    expenses: expenses.map(toExpenseDto),

    // The current page expects this field. Replace this with Member-model
    // data once the team migrates members to Atlas.
    members: [],
  };
};

const settleExpense = async (
  householdId,
  expenseId,
  memberId,
  ExpenseModel = Expense,
) => {
  const expense = await ExpenseModel.findOneAndUpdate(
    {
      _id: expenseId,
      householdId: toNumber(householdId),
    },
    {
      $addToSet: {
        paidByMemberIds: toNumber(memberId),
      },
    },
    {
      new: true,
      runValidators: true,
    },
  ).lean();

  if (!expense) {
    return {
      status: 404,
      error: "Expense not found in this household",
    };
  }

  return { expense: toExpenseDto(expense) };
};

module.exports = {
  createHouseholdExpense,
  listHouseholdExpenses,
  settleExpense,
};