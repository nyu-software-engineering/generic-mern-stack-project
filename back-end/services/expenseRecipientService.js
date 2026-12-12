const User = require("../models/User");

const toCents = (amount) => Math.round(Number(amount) * 100);

const buildEqualSplits = (amount, memberIds) => {
  const totalCents = toCents(amount);
  const baseShare = Math.floor(totalCents / memberIds.length);
  const remainder = totalCents % memberIds.length;

  return [...memberIds]
    .sort((first, second) => first - second)
    .map((memberId, index) => ({
      memberId,
      amount: (baseShare + (index < remainder ? 1 : 0)) / 100,
    }));
};

const loadHouseholdMembers = async (householdId, UserModel = User) =>
  UserModel.find({ householdIds: Number(householdId) })
    .select("memberId firstName lastName")
    .sort({ memberId: 1 })
    .lean();

const toMemberDto = (member) => ({
  id: member.memberId,
  firstName: member.firstName,
  lastName: member.lastName,
});

const resolveRecipientSplits = async (
  householdId,
  { amount, recipientMode, recipientMemberIds = [] },
  UserModel = User,
) => {
  const members = await loadHouseholdMembers(householdId, UserModel);

  if (members.length === 0) {
    return { status: 404, error: "Household not found" };
  }

  const householdMemberIds = members.map((member) => member.memberId);

  if (!["all", "specific"].includes(recipientMode)) {
    return {
        status: 400,
        error: "Choose all roommates or specific roommates",
    };
  }

  const recipientIds =
    recipientMode === "all"
      ? householdMemberIds
      : recipientMemberIds.map(Number);

  const hasDuplicates = new Set(recipientIds).size !== recipientIds.length;
  const hasOutsideMember = recipientIds.some(
    (memberId) => !householdMemberIds.includes(memberId),
  );

  if (
    recipientIds.length === 0 ||
    hasDuplicates ||
    recipientIds.some((memberId) => !Number.isInteger(memberId) || memberId < 1) ||
    hasOutsideMember
  ) {
    return {
      status: 400,
      error: "Choose one or more valid household roommates for this expense",
    };
  }

  return {
    members,
    splits: buildEqualSplits(amount, recipientIds),
  };
};

module.exports = {
  loadHouseholdMembers,
  resolveRecipientSplits,
  toMemberDto,
};