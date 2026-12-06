const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const userIdPattern = /^user-[a-zA-Z0-9_-]+$/;

const eventIdPattern = /^event-[a-zA-Z0-9_-]+$/;

const requestIdPattern = /^request-[a-zA-Z0-9_-]+$/;

function matchesId(value, pattern) {
  return (
    typeof value === "string" &&
    value === value.trim() &&
    (uuidPattern.test(value) || pattern.test(value))
  );
}

export function isValidUserId(value) {
  return matchesId(value, userIdPattern);
}

export function isValidEventId(value) {
  return matchesId(value, eventIdPattern);
}

export function isValidRequestId(value) {
  return matchesId(value, requestIdPattern);
}
export function sendError(res, status, code, message) {
  return res.status(status).json({
    error: {
      code,
      message,
    },
  });
}

export function validationError(message) {
  return {
    status: 400,
    code: "VALIDATION_ERROR",
    message,
  };
}

export function isValidMyEventsFilter(type) {
  return (
    type === undefined ||
    type === "" ||
    type === "joined" ||
    type === "hosting"
  );
}

export function isValidRequestStatus(status) {
  return [
    "accepted",
    "declined",
    "cancelled",
  ].includes(status);
}

export function validateConnectionCreation(body, actorId) {
  if (!isValidUserId(body?.recipientId)) {
    return validationError(
      "A valid recipientId is required."
    );
  }

  if (actorId === body.recipientId) {
    return validationError(
      "You cannot connect with yourself."
    );
  }

  return null;
}

export function validateConnectionUpdate(body) {
  if (!isValidRequestStatus(body?.status)) {
    return validationError(
      "Invalid request status."
    );
  }

  return null;
}