import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

// The User model from the shared database architecture
// (docs/database-architecture.md, section 4). It stores exactly the
// Sprint 2 record, so the public response shape does not change.

// The canonical interest list from the shared architecture (#91). The
// routes validate against the same list through the shared validation
// helpers; the schema enum is the database backstop (sections 6 and
// 10 of the architecture).
const interestValues = [
  "Coffee",
  "Running",
  "Art",
  "Movies",
  "Food",
  "Music",
  "Study",
  "Games",
  "Sports",
  "Hiking",
];

// Login credentials live in a subdocument that only registered users
// carry. Seed users have none and cannot log in. The subdocument is
// stored on the user record and never serialized.
const credentialsSchema = new mongoose.Schema(
  {
    salt: { type: String, required: true },
    hash: { type: String, required: true },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema({
  _id: { type: String, required: true, default: () => randomUUID() },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  credentials: { type: credentialsSchema },
  username: { type: String, default: null },
  bio: { type: String, default: "" },
  location: { type: String, default: "" },
  imageUrl: { type: String, default: "" },
  interests: { type: [String], enum: interestValues, default: [] },
  profileComplete: { type: Boolean, default: false },
});

userSchema.index({ email: 1 }, { unique: true });

// A username is unique only once it is set. Any number of users may
// still have no username, and the comparison ignores letter case.
userSchema.index(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: { username: { $type: "string" } },
    collation: { locale: "en", strength: 2 },
  },
);

userSchema.index({ interests: 1 });

// A stored document serializes to the Sprint 2 record shape: the
// string ID is named id and the Mongoose version key never appears.
// Email and login credentials never leave the server, so the
// transform removes them here as well as in the shared serializer,
// which still decides the rest of the public response shape.
userSchema.set("toJSON", {
  transform(_doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.email;
    delete ret.credentials;
    return ret;
  },
});

export default mongoose.model("User", userSchema);
