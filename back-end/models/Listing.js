import mongoose from "mongoose";

const listingSchema = new mongoose.Schema({
  fulfillment: String,
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
  },
  price: Number,
  quantity: Number,
  paymentMethods: [String],
  status: String,
  createdAt: Date,
  diningHalls: [
    {
      type: String,
      ref: "location",
    },
  ],
  windows: [
    {
      start: Date,
      end: Date,
    },
  ],
});

export const Listing =
  mongoose.models.listing || mongoose.model("listing", listingSchema);
