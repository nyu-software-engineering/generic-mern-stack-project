import mongoose from "mongoose";

const purchaseSchema = new mongoose.Schema({
  listingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "listing",
  },
  buyer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
  },
  diningHall: {
    type: String,
    ref: "location",
  },
  meetAt: Date,
  status: String,
  createdAt: Date,
});

export const Purchase =
  mongoose.models.purchase || mongoose.model("purchase", purchaseSchema);
