import express from "express";
import { mongoose } from "mongoose";
import { createPurchaseSchema, errorMessage } from "../../shared/schemas.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { Listing } from "../models/Listing.js";
import "../models/Location.js";
import { Purchase } from "../models/Purchase.js";

const router = express.Router();

router.post("/api/purchases", requireAuth, async (req, res) => {
  const result = createPurchaseSchema.safeParse(req.body ?? {});
  if (!result.success) {
    return res.status(400).json({ message: errorMessage(result.error) });
  }
  if (!mongoose.isValidObjectId(result.data.listingId)) {
    return res.status(404).json({ message: "Listing not found" });
  }
  const listing = await Listing.findOne({ _id: result.data.listingId }).exec();
  if (!listing) {
    return res.status(404).json({ message: "Listing not found" });
  }
  const online = listing.fulfillment === "online";
  const claimed = await Listing.findOneAndUpdate(
    online
      ? { _id: listing._id, status: "active", quantity: { $gt: 0 } }
      : { _id: listing._id, status: "active" },
    online ? { $inc: { quantity: -1 } } : { $set: { status: "sold" } },
    { returnDocument: "after" },
  );
  if (!claimed) {
    return res.status(409).json({ message: "Listing is no longer available" });
  }
  if (online && claimed.quantity === 0) {
    claimed.status = "sold";
    await claimed.save();
  }
  const purchase = new Purchase({
    listingId: result.data.listingId,
    buyer: req.user._id,
    diningHall: result.data.diningHallId,
    meetAt: result.data.meetAt,
    status: "pending",
    createdAt: new Date().toISOString(),
  });
  await purchase.save();
  const populatedData = await Purchase.findOne({ _id: purchase._id })
    .populate("buyer")
    .populate({
      path: "listingId",
      model: "listing",
      populate: {
        path: "seller",
        model: "user",
      },
    })
    .exec();
  const toReturn = {
    _id: populatedData._id,
    listingId: populatedData.listingId,
    fulfillment: populatedData.listingId.fulfillment,
    seller: populatedData.listingId.seller,
    buyer: req.user,
    price: populatedData.listingId.price,
    paymentMethods: populatedData.listingId.paymentMethods,
    diningHall: populatedData.diningHall,
    meetAt: populatedData.meetAt,
    status: populatedData.status,
    createdAt: populatedData.createdAt,
  };
  return res.status(201).json(toReturn);
});

async function findOwnPurchase(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  const purchase = await Purchase.findOne({ _id: req.params.id }).exec();
  if (!purchase) return null;
  const listing = await Listing.findOne({ _id: purchase.listingId }).exec();
  const isBuyer = purchase.buyer?.equals(req.user._id);
  const isSeller = listing?.seller?.equals(req.user._id);
  return isBuyer || isSeller ? purchase : null;
}

router.get("/api/purchases/:id", requireAuth, async (req, res) => {
  const own = await findOwnPurchase(req);
  if (!own) return res.status(404).json({ message: "Purchase not found" });
  const purchase = await Purchase.findOne({ _id: own._id })
    .populate("buyer")
    .populate("diningHall")
    .populate({
      path: "listingId",
      model: "listing",
      populate: {
        path: "seller",
        model: "user",
      },
    })
    .exec();
  return res.json(purchase);
});

async function putBackOnMarket(listingId) {
  const listing = await Listing.findOne({ _id: listingId }).exec();
  if (!listing) return;
  if (listing.fulfillment === "online") {
    listing.quantity = (listing.quantity ?? 0) + 1;
  }
  if (listing.status === "sold") listing.status = "active";
  await listing.save();
}

const setStatus = (status) => async (req, res) => {
  const purchase = await findOwnPurchase(req);
  if (!purchase) return res.status(404).json({ message: "Purchase not found" });
  if (purchase.status !== "pending") {
    return res
      .status(409)
      .json({ message: `Purchase is already ${purchase.status}` });
  }
  purchase.status = status;
  await purchase.save();
  if (status === "cancelled") await putBackOnMarket(purchase.listingId);
  return res.json(purchase);
};

router.post("/api/purchases/:id/complete", requireAuth, setStatus("completed"));

router.post("/api/purchases/:id/cancel", requireAuth, setStatus("cancelled"));

export default router;
