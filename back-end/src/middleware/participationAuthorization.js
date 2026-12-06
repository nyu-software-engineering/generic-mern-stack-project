import {
  isValidConnectionTransition,
} from "../shared/connectionFields.js";

import {
  isValidUserId,
  isValidRequestStatus,
  validationError,
} from "../shared/participationValidation.js";

export function forbidden(message) {
  return {
    status: 403,
    code: "FORBIDDEN",
    message,
  };
}

export function conflict(code, message) {
  return {
    status: 409,
    code,
    message,
  };
}

export function isResourceOwner(actorId, ownerId) {
  return (
    isValidUserId(actorId) &&
    isValidUserId(ownerId) &&
    actorId === ownerId
  );
}

export function isConnectionParticipant(request, actorId) {
  if (!request) return false;

  return (
    isResourceOwner(actorId, request.senderId) ||
    isResourceOwner(actorId, request.recipientId)
  );
}

export function isEventHost(event, actorId) {
  if (!event) return false;

  return isResourceOwner(
    actorId,
    event.organizerId
  );
}

export function authorizeOwner(actorId, ownerId, message) {
  if (!isResourceOwner(actorId, ownerId)) {
    return forbidden(message);
  }

  return null;
}
export function authorizeConnectionUpdate(
  request,
  actorId,
  nextStatus
) {
  if (!isValidRequestStatus(nextStatus)) {
    return validationError("Invalid request status.");
  }

  if (!request) {
    return {
      status: 404,
      code: "NOT_FOUND",
      message: "Connection request not found.",
    };
  }

  if (nextStatus === "cancelled") {
    if (!isResourceOwner(actorId, request.senderId)) {
      return forbidden(
        "Only the sender can cancel this request."
      );
    }
  } else {
    if (!isResourceOwner(actorId, request.recipientId)) {
      return forbidden(
        "Only the recipient can accept or decline."
      );
    }
  }

  if (
    !isValidConnectionTransition(
      request.status,
      nextStatus
    )
  ) {
    return conflict(
      "INVALID_TRANSITION",
      "This request is no longer pending."
    );
  }

  return null;
}

export function authorizeDisconnect(request, actorId) {
  if (!request) {
    return {
      status: 404,
      code: "NOT_FOUND",
      message: "This connection no longer exists.",
    };
  }

  if (!isConnectionParticipant(request, actorId)) {
    return forbidden(
      "You can only remove your own connections."
    );
  }

  if (
    !isValidConnectionTransition(
      request.status,
      "disconnected"
    )
  ) {
    return {
      status: 404,
      code: "NOT_FOUND",
      message: "This connection no longer exists.",
    };
  }

  return null;
}
export function authorizeGuestParticipation(
  event,
  actorId
) {
  if (!event) {
    return {
      status: 404,
      code: "NOT_FOUND",
      message: "Event not found.",
    };
  }

  if (!isValidUserId(actorId)) {
    return forbidden("Invalid participant identity.");
  }

  if (isEventHost(event, actorId)) {
    return {
      status: 403,
      code: "ORGANIZER_CANNOT_RSVP",
      message:
        "Hosts are separate from guests and cannot RSVP to their own events.",
    };
  }

  return null;
}