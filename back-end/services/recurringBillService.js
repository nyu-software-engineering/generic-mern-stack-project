const RecurringBill = require("../models/RecurringBill");
const Expense = require("../models/Expense");

const toDto = (bill) => {
  const data = bill.toObject ? bill.toObject() : bill;

  return {
    id: data._id.toString(),
    householdId: data.householdId,
    name: data.name,
    description: data.description,
    amount: data.amount,
    payerId: data.payerId,
    frequency: data.frequency,
    active: data.active,
    lastChargedPeriod: data.lastChargedPeriod,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
};

const monthPeriod = (date = new Date()) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;

const createCharge = async (
  bill,
  period,
  ExpenseModel = Expense,
) => {
  const charge = await ExpenseModel.findOneAndUpdate(
    {
      recurringBillId: bill._id,
      chargePeriod: period,
    },
    {
      $setOnInsert: {
        householdId: bill.householdId,
        name: bill.name,
        description: bill.description,
        amount: bill.amount,
        kind: "recurring",
        frequency: "monthly",
        paidByMemberIds: [bill.payerId],
        splits: [],
        recurringBillId: bill._id,
        chargePeriod: period,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
    },
  );

  return charge;
};

const createRecurringBill = async (
  householdId,
  form,
  RecurringBillModel = RecurringBill,
  ExpenseModel = Expense,
  now = new Date(),
) => {
  const bill = await RecurringBillModel.create({
    householdId: Number(householdId),
    name: form.name,
    description: form.description || "",
    amount: Number(form.amount),
    payerId: Number(form.payerId),
    frequency: "monthly",
    active: true,
  });

  const period = monthPeriod(now);
  await createCharge(bill, period, ExpenseModel);

  bill.lastChargedPeriod = period;
  await bill.save();

  return { bill: toDto(bill) };
};

const listRecurringBills = async (
  householdId,
  RecurringBillModel = RecurringBill,
) => {
  const bills = await RecurringBillModel.find({
    householdId: Number(householdId),
  })
    .sort({ createdAt: -1 })
    .lean();

  return { bills: bills.map(toDto) };
};

const createMonthlyCharges = async (
  now = new Date(),
  RecurringBillModel = RecurringBill,
  ExpenseModel = Expense,
) => {
  const period = monthPeriod(now);
  const bills = await RecurringBillModel.find({ active: true });

  for (const bill of bills) {
    await createCharge(bill, period, ExpenseModel);

    if (bill.lastChargedPeriod !== period) {
      bill.lastChargedPeriod = period;
      await bill.save();
    }
  }

  return { period, createdForBills: bills.length };
};

module.exports = {
  createRecurringBill,
  listRecurringBills,
  createMonthlyCharges,
};