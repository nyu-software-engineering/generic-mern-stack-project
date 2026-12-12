const User = require("../models/User");
const toMember = (user) => ({
  id: user.memberId,
  first_name: user.firstName,
  last_name: user.lastName,
  household_ids: user.householdIds,
});

const loadHouseholdMembers = async (householdId, UserModel = User) => {
  const id = Number(householdId);
  if (!Number.isInteger(id)) return [];

  const users = await UserModel.find({ householdIds: id }).lean();
  return users.map(toMember);
};

const isHouseholdMember = async (memberId, householdId, UserModel = User) => {
  const members = await loadHouseholdMembers(householdId, UserModel);
  return members.some((member) => member.id === Number(memberId));
};

module.exports = { loadHouseholdMembers, isHouseholdMember };