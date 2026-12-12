const mongoose = require("mongoose");

const recurringBillSchema = new mongoose.Schema(
  {
    householdId: { type: Number, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, trim: true, default: "", maxlength: 500 },
    amount: { type: Number, required: true, min: 0.01 },
    payerId: { type: Number, required: true },
    frequency: { type: String, enum: ["monthly"], default: "monthly" },
    active: { type: Boolean, default: true },
    lastChargedPeriod: { type: String, default: null },
    splits: {type: [{memberId: {type: Number, required: true,}, amount: {type: Number, required: true, min: 0,},},], default: [],},
  },
  { timestamps: true },
);

recurringBillSchema.index({ householdId: 1, active: 1 });

module.exports =
  mongoose.models.RecurringBill ||
  mongoose.model("RecurringBill", recurringBillSchema);