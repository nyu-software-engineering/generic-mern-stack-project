const mongoose = require("mongoose");

// one row per "settle up" payment between two roommates
const paymentSchema = new mongoose.Schema(
  {
    householdId: {
      type: Number,
      required: true,
      index: true,
    },
    fromMemberId: {
      type: Number,
      required: true,
    },
    toMemberId: {
      type: Number,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    settledAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
