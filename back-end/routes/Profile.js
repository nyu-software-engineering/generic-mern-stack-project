import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import User from "../models/User.js";
import { authenticate, requireAuth } from "../middleware/auth.js";
import reviews from "../data/reviews.js";
import SavedList from "../models/SavedList.js";
import Listing from "../models/Listing.js";
import Review from "../models/Review.js";

const app = express.Router();

// Profile and saved listing routes identify the user from a verified JWT.
const auth = [authenticate, requireAuth];

const AVATAR_DIR = "public/uploads/avatars";
const AVATAR_URL_PREFIX = "/uploads/avatars/";
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, AVATAR_DIR),
    filename: (req, file, cb) => {
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      cb(null, `avatar-${unique}${path.extname(file.originalname).toLowerCase()}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith("image/")),
}).single("photo");

// Delete a previously uploaded avatar file (never touches external URLs).
function removeAvatarFile(photo) {
  if (typeof photo !== "string" || !photo.startsWith(AVATAR_URL_PREFIX)) return;
  fs.unlink(path.join(AVATAR_DIR, path.basename(photo)), () => {});
}


app.get("/api/users/me", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  res.json(user);
});


app.put("/api/users/me", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const allowed = ["name", "bio", "school", "city", "photo"];

  const body = req.body ?? {};

  for (const field of allowed) {
    if (body[field] !== undefined && typeof body[field] !== "string") {
      return res.status(400).json({ error: `${field} must be text.` });
    }
  }

  if (body.name !== undefined && !body.name.trim()) {
    return res.status(400).json({ error: "Name cannot be empty." });
  }

  for (const field of allowed) {
    if (body[field] !== undefined) {
      user[field] = body[field];
    }
  }

  await user.save();
  res.json(user);
});


app.post("/api/users/me/photo", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  avatarUpload(req, res, async (err) => {
    if (err) {
      const tooBig = err.code === "LIMIT_FILE_SIZE";
      return res
        .status(tooBig ? 413 : 400)
        .json({ error: tooBig ? "Image must be 5 MB or smaller." : "Upload failed." });
    }

    if (!req.file) {
      return res.status(400).json({ error: "Please choose an image file." });
    }

    removeAvatarFile(user.photo);
    user.photo = `${AVATAR_URL_PREFIX}${req.file.filename}`;
    await user.save();
    res.status(201).json(user);
  });
});


app.delete("/api/users/me/photo", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  removeAvatarFile(user.photo);
  user.photo = "";
  await user.save();
  res.json(user);
});


app.put("/api/users/me/verifications", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const allowed = ["eduEmail", "govId", "phone"];

  for (const field of allowed) {
    if (typeof req.body[field] === "boolean") {
        user.verifications[field] = req.body[field];
    }
  }

  await user.save();
  res.json(user);
});


// Saved listings middleware

async function requireSavedListUser(req, res, next) {
  const user = await User.exists({ _id: req.userId });

  if (!user) {
    return res.status(404).json({
      error: "User not found"
    });
  }

  next();
}


function validateSavedListingId(req, res, next) {
  const listingId = req.params.listingId;

  if (!/^[a-fA-F0-9]{24}$/.test(listingId)) {
    return res.status(400).json({
      error: "Invalid listing ID"
    });
  }

  req.savedListingId = listingId;
  next();
}

// Retrieve saved listings from MongoDB

async function getSavedListings(req, res) {
  const savedList = await SavedList.findById(
    req.userId
  ).lean();

  const savedIds = (savedList?.listingIds ?? []).filter(
    (id) => /^[a-fA-F0-9]{24}$/.test(String(id))
  );

  const savedListings = await Listing.find({
    _id: { $in: savedIds },
    active: { $ne: false },
  });

  return res.json(savedListings);
}

app.get(
  ["/api/saved", "/api/users/me/saved-listings"],
  auth,
  requireSavedListUser,
  getSavedListings
);


// Save a listing to MongoDB

app.post(
  "/api/saved/:listingId",
  auth,
  requireSavedListUser,
  validateSavedListingId,
  async (req, res) => {
    const { userId, savedListingId } = req;

    const exists = await Listing.exists({
      _id: savedListingId,
      active: { $ne: false },
    });

    if (!exists) {
      return res.status(404).json({
        error: "Listing not found"
      });
    }

    const savedList = await SavedList.findOneAndUpdate(
      { _id: userId },
      { $addToSet: { listingIds: savedListingId } },
      { upsert: true, returnDocument: "after" }
    ).lean();

    const savedIds = savedList.listingIds
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(String(id)))
      .map(String);

    return res.json(savedIds);
  }
);


// Remove a saved listing from MongoDB

app.delete(
  "/api/saved/:listingId",
  auth,
  requireSavedListUser,
  validateSavedListingId,
  async (req, res) => {
    const savedList = await SavedList.findOneAndUpdate(
      { _id: req.userId },
      { $pull: { listingIds: req.savedListingId } },
      { returnDocument: "after" }
    ).lean();

    const savedIds = (savedList?.listingIds ?? [])
      .filter((id) => /^[a-fA-F0-9]{24}$/.test(String(id)))
      .map(String);

    return res.json(savedIds);
  }
);

app.get("/api/users/me/reviews", auth, async (req, res) => {
  const myReviews = await Review.find({
    targetUserId: req.userId,
  }).sort({ createdAt: -1 });

  res.json(myReviews);
});


app.get("/api/users/:userId/reviews/received", async (req, res) => {
  const userId = req.params.userId;
  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const receivedReviews = await Review.find({
    targetUserId: userId,
  }).sort({ createdAt: -1 });

  res.json(receivedReviews);
});


app.get("/api/users/:userId/reviews/submitted", async (req, res) => {
  const userId = req.params.userId;
  const user = await User.findById(userId);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const submittedReviews = await Review.find({
    authorUserId: userId,
  }).sort({ createdAt: -1 });

  res.json(submittedReviews);
});

app.post("/api/reviews", auth, async (req, res) => {
  const { targetUserId, rating, text } = req.body || {};

  if (typeof targetUserId !== "string" || !targetUserId.trim()) {
    return res.status(400).json({ error: "Invalid target user ID." });
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
    typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Enter a valid rating and review." });
  }

  const author = await User.findById(req.userId);
  const target = await User.findById(targetUserId);

  if (!author || !target) {
    return res.status(404).json({ error: "User not found." });
  }

  if (author._id === target._id) {
    return res.status(400).json({ error: "You cannot review yourself." });
  }

  const review = await Review.create({
    targetUserId: target._id,
    authorUserId: author._id,
    author: author.name,
    date: new Date().toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    }),
    rating,
    text: text.trim(),
    likes: 0,
    likedBy: [],
  });

  res.status(201).json(review);
});


app.post("/api/reviews/:reviewId/like", auth, async (req, res) => {
  const reviewId = req.params.reviewId;

  if (!/^[a-fA-F0-9]{24}$/.test(reviewId)) {
    return res.status(400).json({ error: "Invalid review ID." });
  }

  const review = await Review.findOneAndUpdate(
    {
      _id: reviewId,
      likedBy: { $ne: req.userId },
    },
    {
      $addToSet: { likedBy: req.userId },
      $inc: { likes: 1 },
    },
    { returnDocument: "after" }
  );

  if (review) {
    return res.json(review);
  }

  const existingReview = await Review.findById(reviewId);

  if (!existingReview) {
    return res.status(404).json({ error: "Review not found" });
  }

  res.json(existingReview);
});


app.post("/api/auth/logout", async (req, res) => {
  res.status(204).end();
});


app.get("/api/users/me/payment-methods", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  res.json(user.paymentMethods);
});


app.post("/api/users/me/payment-methods", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const newMethod = {
    id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    type: req.body?.type || "Card",
    label: req.body?.label,
    last4: req.body?.last4,
    expiry: req.body?.expiry || "",
    isDefault: user.paymentMethods.length === 0,
  };

  user.paymentMethods.push(newMethod);
  await user.save();
  res.status(201).json(user.paymentMethods);
});


app.put("/api/users/me/payment-methods/:methodId/default", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  user.paymentMethods.forEach((method) => {
    method.isDefault = String(method.id) === String(req.params.methodId);
  });

  await user.save();
  res.json(user.paymentMethods);
});


app.delete("/api/users/me/payment-methods/:methodId", auth, async (req, res) => {
  const user = await User.findById(req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  user.paymentMethods = user.paymentMethods.filter(
    (method) => String(method.id) !== String(req.params.methodId)
  );

  await user.save();
  res.json(user.paymentMethods);
});


// Bad input that reaches the database (wrong type, failed validation) is a 400.
app.use((err, req, res, next) => {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ error: "Invalid input." });
  }

  next(err);
});

export default app;