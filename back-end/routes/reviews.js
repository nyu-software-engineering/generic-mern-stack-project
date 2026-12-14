import express from "express";
import { mongoose } from "mongoose";
import { createReviewSchema, errorMessage } from "../../shared/schemas.js";
import { requireAuth } from "../middleware/requireAuth.js";
import "../models/Listing.js";
import { Purchase } from "../models/Purchase.js";
import { Review } from "../models/Review.js";
import { User } from "../models/User.js";

const router = express.Router();

router.post("/api/review", requireAuth, async (req, res) => {
  const result = createReviewSchema.safeParse(req.body ?? {});
  if (!result.success) {
    return res.status(400).json({ message: errorMessage(result.error) });
  }
  if (!mongoose.isValidObjectId(result.data.purchaseId)) {
    return res.status(404).json({ message: "Purchase not found" });
  }
  const targetPurchase = await Purchase.findOne({
    _id: result.data.purchaseId,
  }).populate({
    path: "listingId",
    model: "listing",
    populate: {
      path: "seller",
      model: "user",
    },
  });
  if (!targetPurchase) {
    return res.status(404).json({ message: "Purchase not found" });
  }
  const sellerId = targetPurchase.listingId.seller._id;
  const isSeller = sellerId.equals(req.user._id);
  const isBuyer = targetPurchase.buyer.equals(req.user._id);
  if (!isSeller && !isBuyer) {
    return res.status(403).json({ message: "Not part of this purchase" });
  }
  const target = isSeller ? targetPurchase.buyer : sellerId;
  const alreadyReviewed = await Review.exists({
    author: req.user._id,
    purchaseId: targetPurchase._id,
  });
  if (alreadyReviewed) {
    return res
      .status(409)
      .json({ message: "You already reviewed this purchase" });
  }
  const review = new Review({
    author: req.user._id,
    target: target,
    purchaseId: result.data.purchaseId,
    rating: result.data.rating,
    comment: result.data.comment,
    createdAt: new Date(),
  });
  await review.save();
  // get average rating of target user and update their rating
  const reviews = await Review.find({
    target: target,
    rating: { $ne: -1 },
  }).exec();
  const avgRating =
    reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length;
  const targetUser = await User.findOne({ _id: target }).exec();
  targetUser.rating = reviews.length
    ? Number((avgRating / 2).toFixed(2))
    : null;
  await targetUser.save();
  res.status(201).json({});
});

export default router;
