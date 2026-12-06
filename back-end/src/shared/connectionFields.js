export const connectionStatuses = Object.freeze([
  "pending",
  "accepted",
  "declined",
  "cancelled",
  "disconnected",
]);

export const activeConnectionStatuses = Object.freeze([
  "pending",
  "accepted",
]);

export function createPairKey(senderId, recipientId) {
  for (const id of [senderId, recipientId]) {
    if (
      typeof id !== "string" ||
      !id.trim() ||
      id !== id.trim() ||
      id.includes(":")
    ) {
      throw new Error("Invalid user identifier");
    }
  }

  if (senderId === recipientId) {
    throw new Error("Users cannot connect with themselves");
  }

  return [senderId, recipientId].sort().join(":");
}

export function isValidConnectionTransition(
  currentStatus,
  nextStatus
) {
  if (currentStatus === "pending") {
    return [
      "accepted",
      "declined",
      "cancelled",
    ].includes(nextStatus);
  }

  if (currentStatus === "accepted") {
    return nextStatus === "disconnected";
  }

  return false;
}