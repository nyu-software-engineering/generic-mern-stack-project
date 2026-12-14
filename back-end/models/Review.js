import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema({
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
  },
  target: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
  },
  purchaseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "purchase",
  },
  rating: Number,
  comment: String,
  createdAt: Date,
});

export const Review =
  mongoose.models.review || mongoose.model("review", reviewSchema);
