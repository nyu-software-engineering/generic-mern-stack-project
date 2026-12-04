import { Router } from "express";
import { store } from "../data/store.js";
import { requireMockUser } from "../middleware/mockIdentity.js";
import User from "../models/User.js";
import { serializePublicUser } from "../shared/serializers.js";
import { normalizeProfileImage } from "../shared/profileImage.js";
import { normalizeInterests } from "../shared/validation.js";

import { guestIds } from "../shared/eventFields.js";

const router = Router();

function invalidInput(res, message) {
  return res.status(400).json({ error: { code: "VALIDATION_ERROR", message } });
}

function userNotFound(res) {
  return res.status(404).json({ error: { code: "NOT_FOUND", message: "User not found." } });
}

function usernameConflict(res) {
  return res.status(409).json({
    error: { code: "DUPLICATE_USERNAME", message: "That username is already taken." },
  });
}

// Usernames are unique without regard to letter case, the same rule
// the database index enforces. The lookup runs with a case insensitive
// collation so the route answers with the shared 409 response instead
// of failing on the index.
async function usernameTaken(res, username, ownId) {
  const existing = await User.findOne({ username }).collation({ locale: "en", strength: 2 });
  if (!existing || existing.id === ownId) return false;
  usernameConflict(res);
  return true;
}

// Saves a profile document. The unique username index is the backstop
// for two updates racing for the same name, and its duplicate key
// error gets the same 409 response as the check above.
async function saveProfile(res, user) {
  try {
    await user.save();
  } catch (error) {
    if (error?.code === 11000 && error?.keyPattern?.username) {
      usernameConflict(res);
      return false;
    }
    throw error;
  }
  return true;
}

// Reads the profile fields a request may set. Returns an object with the
// fields to save, or null after sending a 400 response. Setup requires a
// username, editing does not.
function readProfileFields(req, res, { usernameRequired }) {
  const body = req.body ?? {};
  if (typeof body !== "object" || Array.isArray(body)) {
    invalidInput(res, "Please send the profile fields as an object.");
    return null;
  }
  const { username, name, bio, location, imageUrl, interests } = body;
  const fields = {};

  if (username !== undefined || usernameRequired) {
    const cleaned = typeof username === "string" ? username.trim() : "";
    if (!cleaned) {
      invalidInput(res, "Please choose a username.");
      return null;
    }
    fields.username = cleaned;
  }
  if (name !== undefined) {
    const cleaned = typeof name === "string" ? name.trim() : "";
    if (!cleaned) {
      invalidInput(res, "Please enter your full name.");
      return null;
    }
    fields.name = cleaned;
  }
  if (bio !== undefined) {
    if (typeof bio !== "string") {
      invalidInput(res, "Profile fields must be text.");
      return null;
    }
    fields.bio = bio.trim();
  }
  if (location !== undefined) {
    if (typeof location !== "string") {
      invalidInput(res, "Profile fields must be text.");
      return null;
    }
    fields.location = location.trim();
  }
  if (imageUrl !== undefined) {
    if (typeof imageUrl !== "string") {
      invalidInput(res, "Profile fields must be text.");
      return null;
    }
    const image = normalizeProfileImage(imageUrl);
    if (image === null) {
      invalidInput(res, "Choose a valid profile image or use an HTTP(S) or local image URL.");
      return null;
    }
    fields.imageUrl = image;
  }
  if (interests !== undefined) {
    // The shared helper from #94 checks the value against the shared
    // catalog in the store and returns the canonical list, or null.
    const cleaned = normalizeInterests(interests);
    if (!cleaned) {
      invalidInput(res, "Please choose interests from the shared list.");
      return null;
    }
    fields.interests = cleaned;
  }
  return fields;
}

router.get("/me", requireMockUser, (req, res) => {
  res.set("Cache-Control", "no-store").json(serializePublicUser(req.currentUser));
});

// Reads the interest filter from the query string. The filter may be
// given once, repeated, or separated by commas, and a person must have
// every selected interest to match. The values are checked against the
// shared interest list by normalizeInterests, which also accepts the
// two older spellings from #91. Returns the canonical list, or null
// when any value is not on the shared list.
function readInterestFilter(query) {
  if (query === undefined) return [];
  const values = Array.isArray(query) ? query : [query];
  const parts = [];
  for (const value of values) {
    if (typeof value !== "string") return null;
    for (const part of value.split(",")) {
      if (part.trim()) parts.push(part);
    }
  }
  return normalizeInterests(parts);
}

// Discover people (#99), with search and interest filtering (#100). Only
// complete profiles can be discovered, and a signed in user never sees
// their own profile in the list. The search text matches part of a name
// or username without worrying about capital letters, and no match
// simply returns an empty list.
router.get("/", (req, res) => {
  const { search, interest } = req.query;
  if (search !== undefined && typeof search !== "string") {
    return invalidInput(res, "Search must be text.");
  }
  const selected = readInterestFilter(interest);
  if (!selected) {
    return invalidInput(res, "Please choose interests from the shared list.");
  }
  const text = typeof search === "string" ? search.trim().toLowerCase() : "";
  const currentUserId = req.get("Mock-User-Id");
  const people = store.users
    .filter((user) => user.profileComplete && user.id !== currentUserId)
    .filter(
      (user) =>
        !text ||
        user.name.toLowerCase().includes(text) ||
        (user.username ?? "").toLowerCase().includes(text),
    )
    .filter((user) => selected.every((name) => user.interests.includes(name)))
    .map(serializePublicUser);
  return res.json(people);
});

// The profile statistics count connections and events. Those records
// still live in the in-memory store until their own integration tasks
// move them to MongoDB, so the counts keep reading the store for now.
function profileStats(userId) {
  const connections = new Set();
  for (const request of store.connectionRequests) {
    if (request.status !== "accepted") continue;
    if (request.senderId === userId) connections.add(request.recipientId);
    else if (request.recipientId === userId) connections.add(request.senderId);
  }

  const activeEvents = store.events.filter((event) => event.status === "active");
  return {
    connections: connections.size,
    hosted: activeEvents.filter((event) => event.organizerId === userId).length,
    attended: activeEvents.filter((event) => guestIds(event).includes(userId)).length,
  };
}

// Profile retrieval (#98), shared with person details (#99). The user
// record comes from MongoDB through the User model (#171).
router.get("/:userId", async (req, res) => {
  const user = await User.findById(req.params.userId);
  if (!user) return userNotFound(res);
  const profile = serializePublicUser(user.toJSON());
  if (user.profileComplete) profile.stats = profileStats(user.id);
  return res.json(profile);
});

// Update a profile (#98). The acting user comes from the header, so a
// profile can only be updated by its owner.
router.patch("/:userId", requireMockUser, async (req, res) => {
  const user = await User.findById(req.params.userId);
  if (!user) return userNotFound(res);
  if (user.id !== req.currentUser.id) {
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You can only update your own profile." },
    });
  }
  const fields = readProfileFields(req, res, { usernameRequired: false });
  if (!fields) return undefined;
  if (fields.username && (await usernameTaken(res, fields.username, user.id))) return undefined;
  Object.assign(user, fields);
  if (!(await saveProfile(res, user))) return undefined;
  return res.json(serializePublicUser(user.toJSON()));
});

// Profile setup (#98) updates the record registration created, so it is
// defined here with the other user routes and mounted at /api/profiles.
const profilesRouter = Router();

profilesRouter.post("/", requireMockUser, async (req, res) => {
  const user = await User.findById(req.currentUser.id);
  if (!user) return userNotFound(res);
  const fields = readProfileFields(req, res, { usernameRequired: true });
  if (!fields) return undefined;
  if (fields.username && (await usernameTaken(res, fields.username, user.id))) return undefined;
  Object.assign(user, fields);
  user.profileComplete = true;
  if (!(await saveProfile(res, user))) return undefined;
  return res.json(serializePublicUser(user.toJSON()));
});

export default router;
export { profilesRouter };
