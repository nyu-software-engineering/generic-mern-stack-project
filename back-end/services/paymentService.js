const Payment = require("../models/Payment");

const roundCents = (value) => Math.round(Number(value) * 100) / 100;

const toPaymentDto = (payment) => {
  const data = payment.toObject ? payment.toObject() : payment;

  return {
    id: data._id ? data._id.toString() : undefined,
    householdId: data.householdId,
    fromMemberId: data.fromMemberId,
    toMemberId: data.toMemberId,
    amount: data.amount,
    settledAt: new Date(data.settledAt).toISOString(),
  };
};

// saves one settled payment to MongoDB and returns it
const savePayment = async (
  householdId,
  { fromMemberId, toMemberId, amount },
  PaymentModel = Payment,
) => {
  const saved = await PaymentModel.create({
    householdId: Number(householdId),
    fromMemberId: Number(fromMemberId),
    toMemberId: Number(toMemberId),
    amount: roundCents(amount),
  });

  return toPaymentDto(saved);
};

// every saved payment, oldest first (all households when householdId is not given)
const listPayments = async (householdId, PaymentModel = Payment) => {
  const query = householdId === undefined ? {} : { householdId: Number(householdId) };
  const saved = await PaymentModel.find(query).sort({ settledAt: 1 }).lean();

  return saved.map(toPaymentDto);
};

module.exports = { savePayment, listPayments };
