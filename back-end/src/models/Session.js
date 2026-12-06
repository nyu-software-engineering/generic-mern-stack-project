import { randomUUID } from "node:crypto";
import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  _id: { type: String, required: true, default: () => randomUUID() },
  userId: { type: String, ref: "User", required: true },
  createdAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
});

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1 });

export default mongoose.model("Session", sessionSchema);
