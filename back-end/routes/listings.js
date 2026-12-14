import express from "express";
import { mongoose } from "mongoose";
import { z } from "zod";
import { locations } from "../../shared/locations.js";
import {
  createListingSchema,
  errorMessage,
  fulfillments,
} from "../../shared/schemas.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { Listing } from "../models/Listing.js";
import { Location } from "../models/Location.js";
import { Purchase } from "../models/Purchase.js";
import "../models/User.js";

const router = express.Router();

const isDate = (v) => !Number.isNaN(Date.parse(v));
const listingsQuery = z.object({
  fulfillment: z.enum(fulfillments).optional(),
  diningHall: z
    .string()
    .refine(
      (name) => locations.some((l) => l.name === name),
      "Unknown dining hall",
    )
    .optional(),
  from: z.string().refine(isDate, "from must be a date-time").optional(),
  to: z.string().refine(isDate, "to must be a date-time").optional(),
});

router.get("/api/listings", async (req, res) => {
  const result = listingsQuery.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ message: errorMessage(result.error) });
  }
  const { fulfillment, diningHall, from, to } = result.data;

  const filter = { status: "active" };
  if (fulfillment) filter.fulfillment = fulfillment;
  if (diningHall) {
    const hallId = locations.find((l) => l.name === diningHall).id;
    filter.$or = [{ fulfillment: "online" }, { diningHalls: hallId }];
  }
  if (from || to) {
    filter.windows = {
      $elemMatch: {
        ...(from && { end: { $gte: new Date(from) } }),
        ...(to && { start: { $lte: new Date(to) } }),
      },
    };
  }

  const listings = await Listing.find(filter)
    .populate("seller")
    .populate({ path: "diningHalls", model: Location })
    .exec();
  return res.json(listings);
});

router.get("/api/listings/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Listing not found" });
  }
  // const listing = listingData.find((l) => l.id === req.params.id);
  const listing = await Listing.findOne({ _id: req.params.id })
    .populate("seller")
    .populate({
      path: "diningHalls",
      model: "location",
    })
    .exec();
  if (!listing) {
    return res.status(404).json({ message: "Listing not found" });
  }
  return res.json(listing);
});

router.get("/api/listings/:id/purchases", requireAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Listing not found" });
  }
  const listing = await Listing.findOne({ _id: req.params.id }).exec();
  if (!listing?.seller?.equals(req.user._id)) {
    return res.status(404).json({ message: "Listing not found" });
  }
  const purchases = await Purchase.find({ listingId: req.params.id })
    .sort({ createdAt: -1 })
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
  return res.json(purchases);
});

router.post("/api/listings", requireAuth, async (req, res) => {
  const result = createListingSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: errorMessage(result.error) });
  }
  const body = result.data;
  const inPerson = body.fulfillment === "in_person";
  let listing = new Listing({
    fulfillment: body.fulfillment,
    seller: req.user._id,
    price: body.price,
    paymentMethods: body.paymentMethods,
    status: "active",
    createdAt: new Date().toISOString(),
    windows: body.windows,
    ...(inPerson
      ? {
          diningHalls: body.diningHallIds,
        }
      : { quantity: body.quantity }),
  });
  await listing.save();
  return res.status(201).json(listing);
});

router.get("/api/me/listings", requireAuth, async (req, res) => {
  const mylistings = await Listing.find({ seller: req.user._id }).populate({
    path: "diningHalls",
    model: Location,
  });

  return res.json(mylistings);
});

export default router;
