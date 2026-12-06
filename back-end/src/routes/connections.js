import { Router } from "express";


import User from "../models/User.js";
import ConnectionRequest from "../models/ConnectionRequest.js";

import { requireAuth } from "../middleware/requireAuth.js";

import {authorizeOwner, authorizeConnectionUpdate, authorizeDisconnect,} from "../middleware/participationAuthorization.js";

import {sendError,isValidUserId,isValidRequestId,validateConnectionCreation,validateConnectionUpdate,} from "../shared/participationValidation.js";

import {createPairKey, activeConnectionStatuses,} from "../shared/connectionFields.js";

import { serializePublicUser } from "../shared/serializers.js";

const router = Router();

function sendRouteError(res, error) {
  return sendError(
    res,
    error.status,
    error.code,
    error.message
  );
}

function findActiveRelationship(pairKey) {
  return ConnectionRequest.findOne({
    pairKey,
    status: {
      $in: [...activeConnectionStatuses],
    },
  });
}

function sendRelationshipConflict(res, relationship) {
  if (relationship?.status === "accepted") {
    return sendError(
      res,
      409,
      "ALREADY_CONNECTED",
      "You are already connected."
    );
  }

  if (relationship?.status === "pending") {
    return sendError(
      res,
      409,
      "REQUEST_ALREADY_PENDING",
      "A connection request is already pending."
    );
  }

  return sendError(
    res,
    409,
    "RELATIONSHIP_CONFLICT",
    "The relationship changed. Please try again."
  );
}

// POST /api/connections/requests
// Send a connection request.
router.post(
  "/connections/requests",
  requireAuth,
  async (req, res) => {
    const senderId = req.currentUser.id;
    const recipientId = req.body?.recipientId;

    const validation = validateConnectionCreation(
      req.body,
      senderId
    );

    if (validation) {
      return sendRouteError(res, validation);
    }

    const recipient = await User.exists({
      _id: recipientId,
    });

    if (!recipient) {
      return sendError(
        res,
        404,
        "NOT_FOUND",
        "Recipient not found."
      );
    }

    const pairKey = createPairKey(
      senderId,
      recipientId
    );

    const existingRequest =
      await findActiveRelationship(pairKey);

    if (existingRequest) {
      return sendRelationshipConflict(
        res,
        existingRequest
      );
    }

    try {
      const connectionRequest =
        await ConnectionRequest.create({
          senderId,
          recipientId,
          status: "pending",
        });

      return res.status(201).json(
        connectionRequest.toJSON()
      );
    } catch (error) {
      if (
        error.code === 11000 &&
        error.keyPattern?.pairKey === 1
      ) {
        const relationship =
          await findActiveRelationship(pairKey);

        return sendRelationshipConflict(
          res,
          relationship
        );
      }

      throw error;
    }
  }
);

// GET /api/users/:userId/connection-requests
// Retrieve incoming and outgoing pending requests.
router.get(
  "/users/:userId/connection-requests",
  requireAuth,
  async (req, res) => {
    const { userId } = req.params;

    if (!isValidUserId(userId)) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid user identifier."
      );
    }

    const user = await User.exists({
      _id: userId,
    });

    if (!user) {
      return sendError(
        res,
        404,
        "NOT_FOUND",
        "User not found."
      );
    }

    const authorization = authorizeOwner(
      req.currentUser.id,
      userId,
      "You can only view your own requests."
    );

    if (authorization) {
      return sendRouteError(res, authorization);
    }

    const requests = await ConnectionRequest.find({
      status: "pending",

      $or: [
        { senderId: userId },
        { recipientId: userId },
      ],
    });

    return res.status(200).json(
      requests.map(
        (request) => request.toJSON()
      )
    );
  }
);

// PATCH /api/connections/requests/:requestId
// Accept, decline, or cancel a pending request.
router.patch(
  "/connections/requests/:requestId",
  requireAuth,
  async (req, res) => {
    const { requestId } = req.params;
    const actorId = req.currentUser.id;
    const { status } = req.body ?? {};

    if (!isValidRequestId(requestId)) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid request identifier."
      );
    }

    const validation = validateConnectionUpdate(req.body);

    if (validation) {
      return sendRouteError(res, validation);
    }

    const connectionRequest =
      await ConnectionRequest.findById(requestId);

    const authorization = authorizeConnectionUpdate(
      connectionRequest,
      actorId,
      status
    );

    if (authorization) {
      return sendRouteError(res, authorization);
    }

    const roleField =
      status === "cancelled"
        ? "senderId"
        : "recipientId";

    const updatedRequest =
      await ConnectionRequest.findOneAndUpdate(
        {
          _id: requestId,
          status: "pending",
          [roleField]: actorId,
        },
        {
          $set: { status },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    if (!updatedRequest) {
      return sendError(
        res,
        409,
        "INVALID_TRANSITION",
        "This request is no longer pending."
      );
    }

    return res.status(200).json(
      updatedRequest.toJSON()
    );
  }
);
// DELETE /api/users/:userId/connections/:personId
// Disconnect an accepted relationship.
router.delete(
  "/users/:userId/connections/:personId",
  requireAuth,
  async (req, res) => {
    const { userId, personId } = req.params;
    const actorId = req.currentUser.id;

    if (
      !isValidUserId(userId) ||
      !isValidUserId(personId)
    ) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid user identifier."
      );
    }

    const ownership = authorizeOwner(
      actorId,
      userId,
      "You can only remove your own connections."
    );

    if (ownership) {
      return sendRouteError(res, ownership);
    }

    if (userId === personId) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "You cannot disconnect from yourself."
      );
    }

    const pairKey = createPairKey(
      userId,
      personId
    );

    const connection =
      await ConnectionRequest.findOne({
        pairKey,
        status: "accepted",
      });

    const authorization = authorizeDisconnect(
      connection,
      actorId
    );

    if (authorization) {
      return sendRouteError(res, authorization);
    }

    const disconnected =
      await ConnectionRequest.findOneAndUpdate(
        {
          _id: connection._id,
          status: "accepted",
          $or: [
            { senderId: actorId },
            { recipientId: actorId },
          ],
        },
        {
          $set: {
            status: "disconnected",
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    if (!disconnected) {
      return sendError(
        res,
        404,
        "NOT_FOUND",
        "This connection no longer exists."
      );
    }

    return res.status(204).end();
  }
);

// GET /api/users/:userId/connections
// Retrieve the user's accepted connections.
router.get(
  "/users/:userId/connections",
  requireAuth,
  async (req, res) => {
    const { userId } = req.params;

    if (!isValidUserId(userId)) {
      return sendError(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid user identifier."
      );
    }

    const user = await User.exists({
      _id: userId,
    });

    if (!user) {
      return sendError(
        res,
        404,
        "NOT_FOUND",
        "User not found."
      );
    }

    const authorization = authorizeOwner(
      req.currentUser.id,
      userId,
      "You can only view your own connections."
    );

    if (authorization) {
      return sendRouteError(res, authorization);
    }

    const relationships =
      await ConnectionRequest.find({
        status: "accepted",
        $or: [
          { senderId: userId },
          { recipientId: userId },
        ],
      });

    const connectedIds = new Set();

    for (const relationship of relationships) {
      if (relationship.senderId === userId) {
        connectedIds.add(
          relationship.recipientId
        );
      } else {
        connectedIds.add(
          relationship.senderId
        );
      }
    }

    const connections = await User.find({
      _id: {
        $in: [...connectedIds],
      },
    });

    return res.status(200).json(
      connections.map(serializePublicUser)
    );
  }
);

export default router;
