import express from "express";
import users from "../data/users.js";
import listings from "../data/listings.js";
import reviews from "../data/reviews.js";
import SavedList from "../models/SavedList.js";

const app = express.Router();

const publicUser = ({ password, ...rest }) => rest;

app.use((req, res, next) => {
  req.userId = req.header("x-user-id") || "user1";
  next();
});

app.get("/api/users/me", (req, res) => {
  const user = users.find((u) => u.id === req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  res.json(publicUser(user));
});

app.put("/api/users/me", (req, res) => {
  const user = users.find((u) => u.id === req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const allowed = ["name", "bio", "school", "city", "photo"];

  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      user[field] = req.body[field];
    }
  }

  res.json(publicUser(user));
});

app.put("/api/users/me/verifications", (req, res) => {
  const user = users.find((u) => u.id === req.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const allowed = ["eduEmail", "govId", "phone"];

  for (const field of allowed) {
    if (typeof req.body[field] === "boolean") {
      user.verifications[field] = req.body[field];
    }
  }

  res.json(publicUser(user));
});

app.get("/api/users/me/listings", (req, res) => {
  const userListings = listings.filter(
    (listing) => String(listing.ownerId || listing.userId) === String(req.userId)
  );

  res.json({
    active: userListings.filter((listing) => listing.active !== false),
    past: userListings.filter((listing) => listing.active === false),
  });
});

app.delete("/api/users/me/listings/:listingId", (req, res) => {
  const index = listings.findIndex(
    (listing) =>
      String(listing.id) === String(req.params.listingId) &&
      String(listing.ownerId || listing.userId) === String(req.userId)
  );

  if (index === -1) {
    return res.status(404).json({ error: "Listing not found." });
  }

  listings.splice(index, 1);
  res.json({ success: true });
});


// Saved listings middleware

// Temporary mock identity until shared JWT middleware is integrated.
function requireSavedListUser(req, res, next) {
  const userId = req.get("x-user-id");

  if (!userId) {
    return res.status(401).json({
      error: "Sign in to manage saved listings."
    });
  }

  if (!users.some((user) => user.id === userId)) {
    return res.status(404).json({
      error: "User not found"
    });
  }

  req.savedListUserId = userId;
  next();
}

function validateSavedListingId(req, res, next) {
  const rawId = req.params.listingId;
  const listingId = Number(rawId);

  if (!/^[1-9]\d*$/.test(rawId) || !Number.isSafeInteger(listingId)) {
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
    req.savedListUserId
  ).lean();

  const savedIds = new Set(savedList?.listingIds ?? []);

  const savedListings = listings.filter(
    (listing) => savedIds.has(listing.id) && listing.active !== false
  );

  return res.json(savedListings);
}

app.get(
  ["/api/saved", "/api/users/me/saved-listings"],
  requireSavedListUser,
  getSavedListings
);


// Save a listing to MongoDB

app.post(
  "/api/saved/:listingId",
  requireSavedListUser,
  validateSavedListingId,
  async (req, res) => {
    const { savedListUserId, savedListingId } = req;

    const exists = listings.some(
      (listing) =>
        listing.id === savedListingId &&
        listing.active !== false
    );

    if (!exists) {
      return res.status(404).json({
        error: "Listing not found"
      });
    }

    const savedList = await SavedList.findOneAndUpdate(
      { _id: savedListUserId },
      { $addToSet: { listingIds: savedListingId } },
      { upsert: true, returnDocument: "after" }
    );

    return res.json(savedList.listingIds);
  }
);


// Remove a saved listig from MongoDB

app.delete(
  "/api/saved/:listingId",
  requireSavedListUser,
  validateSavedListingId,
  async (req, res) => {
    const savedList = await SavedList.findOneAndUpdate(
      { _id: req.savedListUserId },
      { $pull: { listingIds: req.savedListingId } },
      { returnDocument: "after" }
    );

    return res.json(savedList?.listingIds ?? []);
  }
);


app.get("/api/users/me/reviews", (req, res) => {
  const myReviews = reviews.filter((review) => review.targetUserId === req.userId);
  res.json(myReviews);
});

app.get("/api/users/:userId/reviews/received", (req, res) => {
  const userId = req.params.userId;
  const user = users.find((u) => u.id === userId);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const receivedReviews = reviews.filter(
    (review) => review.targetUserId === userId
  );

  res.json(receivedReviews);
});

app.get("/api/users/:userId/reviews/submitted", (req, res) => {
  const userId = req.params.userId;
  const user = users.find((u) => u.id === userId);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const submittedReviews = reviews.filter(
    (review) => review.authorUserId === userId
  );

  res.json(submittedReviews);
});

app.post("/api/reviews", (req, res) => {
  const { targetUserId, rating, text } = req.body || {};

  const author = users.find((user) => user.id === req.userId);
  const target = users.find((user) => user.id === targetUserId);

  if (!author || !target) {
    return res.status(404).json({ error: "User not found." });
  }

  if (author.id === target.id) {
    return res.status(400).json({ error: "You cannot review yourself." });
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5 ||
    typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "Enter a valid rating and review." });
  }

  const review = {
    id: Math.max(0, ...reviews.map((review) => review.id)) + 1,
    targetUserId: target.id,
    authorUserId: author.id,
    author: author.name,
    date: new Date().toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    }),
    rating,
    text: text.trim(),
    likes: 0,
    likedBy: [],
  };

  reviews.push(review);
  res.status(201).json(review);
});

app.post("/api/reviews/:reviewId/like", (req, res) => {
  const reviewId = Number(req.params.reviewId);
  const review = reviews.find((review) => review.id === reviewId);

  if (!review) {
    return res.status(404).json({ error: "Review not found" });
  }

  if (!review.likedBy.includes(req.userId)) {
    review.likedBy.push(req.userId);
    review.likes++;
  }

  res.json(review);
});

app.post("/api/auth/logout", (req, res) => {
  res.status(204).end();
});

app.get("/api/users/me/payment-methods", (req, res) => {
  const user = users.find((u) => String(u.id) === String(req.userId));

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  if (!Array.isArray(user.paymentMethods)) {
    user.paymentMethods = [
      { id: "pm1", type: "Card", label: "Visa", last4: "4242", expiry: "08/28", isDefault: true },
    ];
  }

  res.json(user.paymentMethods);
});

app.post("/api/users/me/payment-methods", (req, res) => {
  const user = users.find((u) => String(u.id) === String(req.userId));

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  if (!Array.isArray(user.paymentMethods)) {
    user.paymentMethods = [];
  }

  const newMethod = {
    id: `pm_${Date.now()}`,
    type: req.body.type || "Card",
    label: req.body.label,
    last4: req.body.last4,
    expiry: req.body.expiry || "",
    isDefault: user.paymentMethods.length === 0,
  };

  user.paymentMethods.push(newMethod);
  res.status(201).json(user.paymentMethods);
});

app.put("/api/users/me/payment-methods/:methodId/default", (req, res) => {
  const user = users.find((u) => String(u.id) === String(req.userId));

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  user.paymentMethods = (user.paymentMethods || []).map((method) => ({
    ...method,
    isDefault: String(method.id) === String(req.params.methodId),
  }));

  res.json(user.paymentMethods);
});

app.delete("/api/users/me/payment-methods/:methodId", (req, res) => {
  const user = users.find((u) => String(u.id) === String(req.userId));

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  user.paymentMethods = (user.paymentMethods || []).filter(
    (method) => String(method.id) !== String(req.params.methodId)
  );

  res.json(user.paymentMethods);
});

export default app;