const mongoose = require("mongoose");

const splitSchema = new mongoose.Schema(
  {
    memberId: {
      type: Number,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const expenseSchema = new mongoose.Schema(
  {
    householdId: {
      type: Number,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    kind: {
      type: String,
      required: true,
      enum: ["one-time", "recurring", "other"],
      default: "one-time",
    },
    frequency: {
      type: String,
      enum: ["monthly", null],
      default: null,
    },
    paidByMemberIds: {
      type: [Number],
      required: true,
      default: [],
    },
    splits: {
      type: [splitSchema],
      default: [],
    },
     recurringBillId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "RecurringBill",
        default: null,
    },
        chargePeriod: {
        type: String,
        default: null,
    },
  },
  {
    timestamps: true,
  },
);

expenseSchema.index({ householdId: 1, createdAt: -1 });
expenseSchema.index(
  { recurringBillId: 1, chargePeriod: 1 },
  {
    unique: true,
    partialFilterExpression: { recurringBillId: { $type: "objectId" } },
  },
);

module.exports = mongoose.model("Expense", expenseSchema);