const mongoose = require("mongoose");

const rentShareSchema = new mongoose.Schema(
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

const rentSplitSchema = new mongoose.Schema(
  {
    householdId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    totalRent: {
      type: Number,
      required: true,
      min: 0.01,
    },
    shares: {
      type: [rentShareSchema],
      required: true,
      validate: {
        validator: (shares) => shares.length > 0,
        message: "A rent split must include at least one share",
      },
    },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.RentSplit ||
  mongoose.model("RentSplit", rentSplitSchema);