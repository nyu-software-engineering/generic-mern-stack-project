const User = require("../models/User");

// used when no balance check is passed in, so every roommate counts as settled
const loadNoBalances = async () => ({});

const toId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
};

// Removes a roommate from a household in MongoDB once their balance is settled.
// Household membership is the householdIds list saved on each user.
// Returns { removed } on success, or { status, error } when the removal is not allowed.
const removeRoommate = async (
  { householdId, memberId, requesterId } = {},
  { UserModel = User, loadBalances = loadNoBalances } = {},
) => {
  const houseId = toId(householdId);
  const roommateId = toId(memberId);
  const removerId = toId(requesterId);

  if (houseId === null || roommateId === null || removerId === null) {
    return {
      status: 400,
      error: "householdId, memberId and requesterId must be numbers",
    };
  }

  if (roommateId === removerId) {
    return {
      status: 400,
      error: "You cannot remove yourself from the household",
    };
  }

  const inHousehold = (id) =>
    UserModel.findOne({ memberId: id, householdIds: houseId }).lean();

  if (!(await inHousehold(removerId))) {
    return {
      status: 403,
      error: "Only members of this household can remove roommates",
    };
  }

  const roommate = await inHousehold(roommateId);

  if (!roommate) {
    return {
      status: 404,
      error: "This person is not a member of the household",
    };
  }

  const balances = await loadBalances(houseId);
  const owed = Number(balances[roommateId] || 0);

  if (owed !== 0) {
    return {
      status: 409,
      error: `${roommate.firstName} still has an outstanding balance of $${Math.abs(owed).toFixed(2)}. Settle it before removing them.`,
    };
  }

  await UserModel.updateOne(
    { memberId: roommateId },
    { $pull: { householdIds: houseId } },
  );

  return {
    removed: {
      id: roommate.memberId,
      firstName: roommate.firstName,
      lastName: roommate.lastName,
      householdId: houseId,
    },
  };
};

module.exports = {
  removeRoommate,
};
