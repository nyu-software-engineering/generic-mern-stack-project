import express from 'express';
import multer from "multer";
import path from "path";
import fs from "fs";
import mongoose from "mongoose";
import Listing from "../models/Listing.js";
import PaymentMethod from "../models/PaymentMethod.js";
import { matchedData } from "express-validator";
import { authenticate, requireAuth } from "../middleware/auth.js";
import { listingRules, handleValidation } from "../validators/listingRules.js";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatDate = date => {
    const [year, month, day] = date.split("-");
    return `${months[Number(month) - 1]} ${Number(day)}`;
};

const formatPrice = amount => `$${amount.toLocaleString("en-US")}`;

const router = express.Router();

router.use(authenticate);

router.get("/api/users/me/listings", requireAuth, async (req, res) => {
    const mine = await Listing.find({ ownerId: req.userId }).sort({ createdAt: -1 });

    res.json({
        active: mine.filter(listing => listing.active),
        past: mine.filter(listing => !listing.active),
    });
});

router.delete("/api/users/me/listings/:listingId", (req,res) => {
    const index = listings.findIndex(listing => listing.id === Number(req.params.listingId));
    if (index === -1){
        return res.status(404).json({ error: "Listing not found." });
    }
    if (listings[index].ownerId != req.userId){
        return res.status(403).json({ error: "You can only delete your own listings." });
    }
    listings.splice(index, 1);
    res.status(204).end();
});

router.put("/api/listings/:listingId", (req, res) => {
    const listing = listings.find(listing => listing.id === Number(req.params.listingId));

    if (!listing) {
        return res.status(404).json({ error: "Listing not found." });
    }
    if (listing.ownerId !== req.userId) {
        return res.status(403).json({ error: "You can only edit your own listings." });
    }

    const allowed = ["title", "location", "price", "availability", "startDate", "endDate", "description", "image", "photos", "active"];
    for (const field of allowed) {
        if (req.body[field] !== undefined) {
            listing[field] = req.body[field];
        }
    }

    res.json(listing);
});

router.get("/api/listings", async (req, res) => {
    const found = await Listing.find({ active: true }).sort({ createdAt: -1 });
    res.json(found);
});

router.get("/api/listings/:listingId", async (req, res) => {
    const { listingId } = req.params;

    if (!mongoose.isValidObjectId(listingId)) {
        return res.status(404).json({ error: "Listing not found." });
    }

    const listing = await Listing.findById(listingId);

    if (!listing || (!listing.active && listing.ownerId !== req.userId)) {
        return res.status(404).json({ error: "Listing not found." });
    }
    res.json(listing);
});

fs.mkdirSync("public/uploads", { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, "public/uploads"),
    filename: (req, file, cb) => {
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        cb(null, `${file.fieldname}-${unique}${path.extname(file.originalname)}`);
    },
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, 
    fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith("image/")), 
});

router.post("/api/uploads/listing-images", upload.array("photos", 10), (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: "No images uploaded." });
    }

    const urls = req.files.map(file => `/uploads/${file.filename}`);
    res.status(201).json({ urls: urls });
});

router.post("/api/listings", requireAuth, listingRules(false), handleValidation, async (req, res) => {
    const data = matchedData(req, { locations: ["body"] });

    if (new Date(data.startDate) > new Date(data.endDate)) {
        return res.status(400).json({ error: "startDate must be on or before endDate." });
    }

    const listing = await Listing.create({ ...data, ownerId: req.userId });
    res.status(201).json(listing);
});

router.get("/api/users/me/payment-methods", requireAuth, async (req, res) => {
    const methods = await PaymentMethod.find({ userId: req.userId }).sort({ isDefault: -1, createdAt: 1 });
    res.json(methods);
});

export default router;