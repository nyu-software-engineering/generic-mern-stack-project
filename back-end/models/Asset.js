const mongoose = require("mongoose");

const assetSchema = new mongoose.Schema(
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
      maxlength: 200,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    currentValue: {
      type: Number,
      min: 0,
      default: null,
    },
    datePurchased: {
      type: String,
      required: true,
    },
    paidBy: {
      type: [String],
      required: true,
    },
    ownerId: {
      type: Number,
      default: null,
    },
    image: {
      type: String,
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Asset", assetSchema);
