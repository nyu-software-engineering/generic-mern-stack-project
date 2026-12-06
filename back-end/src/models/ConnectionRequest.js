import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import {
  connectionStatuses,
  activeConnectionStatuses,
  createPairKey,
} from "../shared/connectionFields.js";

const connectionRequestSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      default: () => randomUUID(),
    },

    senderId: {
      type: String,
      required: true,
      ref: "User",
      immutable: true,
    },

    recipientId: {
      type: String,
      required: true,
      ref: "User",
      immutable: true,
    },

    status: {
      type: String,
      required: true,
      enum: connectionStatuses,
      default: "pending",
    },

    pairKey: {
      type: String,
      required: true,
      immutable: true,
    },
  },
  {
    collection: "connectionRequests",
  }
);

// Generate and validate the canonical relationship identifier.
connectionRequestSchema.pre("validate", function () {
  try {
    const expectedPairKey = createPairKey(
      this.senderId,
      this.recipientId
    );

    if (this.isNew) {
      this.pairKey = expectedPairKey;
    } else if (this.pairKey !== expectedPairKey) {
      this.invalidate(
        "pairKey",
        "Invalid relationship identifier"
      );
    }
  } catch (error) {
    this.invalidate("recipientId", error.message);
  }
});

// Incoming requests and accepted connections.
connectionRequestSchema.index({
  recipientId: 1,
  status: 1,
});

// Outgoing requests and accepted connections.
connectionRequestSchema.index({
  senderId: 1,
  status: 1,
});

// Only one active relationship per user pair.
connectionRequestSchema.index(
  { pairKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: {
        $in: [...activeConnectionStatuses],
      },
    },
  }
);

// Preserve the existing public API response.
connectionRequestSchema.set("toJSON", {
  transform(_doc, ret) {
    return {
      id: ret._id,
      senderId: ret.senderId,
      recipientId: ret.recipientId,
      status: ret.status,
    };
  },
});

export default mongoose.model(
  "ConnectionRequest",
  connectionRequestSchema
);