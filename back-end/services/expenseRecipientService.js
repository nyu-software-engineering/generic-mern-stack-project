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

const PERCENTAGE_PATTERN = /^(?:0|[1-9]\d?|100)(?:\.\d{1,2})?$/;

const toBasisPoints = (percentage) => {
  const normalized = String(percentage);

  if (!PERCENTAGE_PATTERN.test(normalized)) {
    return null;
  }

  const basisPoints = Math.round(Number(normalized) * 100);

  return basisPoints > 0 && basisPoints <= 10000
    ? basisPoints
    : null;
};

const buildPercentageSplits = (
  amount,
  recipientIds,
  recipientPercentages,
) => {
  if (
    !Array.isArray(recipientPercentages) ||
    recipientPercentages.length !== recipientIds.length
  ) {
    return {
      error:
        "Provide a percentage for every roommate selected for a custom split",
    };
  }

  const percentagesByMemberId = new Map();

  for (const recipient of recipientPercentages) {
    const memberId = Number(recipient.memberId);
    const basisPoints = toBasisPoints(recipient.percentage);

    if (
      !recipientIds.includes(memberId) ||
      percentagesByMemberId.has(memberId) ||
      basisPoints === null
    ) {
      return {
        error:
          "Custom percentages must match the selected household roommates",
      };
    }

    percentagesByMemberId.set(memberId, basisPoints);
  }

  const totalBasisPoints = [...percentagesByMemberId.values()].reduce(
    (total, percentage) => total + percentage,
    0,
  );

  if (totalBasisPoints !== 10000) {
    return {
      error: "Custom percentages must total exactly 100%",
    };
  }

  const totalCents = toCents(amount);

  const calculatedShares = recipientIds
    .map((memberId) => {
      const basisPoints = percentagesByMemberId.get(memberId);
      const numerator = totalCents * basisPoints;

      return {
        memberId,
        cents: Math.floor(numerator / 10000),
        remainder: numerator % 10000,
      };
    })
    .sort((first, second) => {
      if (second.remainder !== first.remainder) {
        return second.remainder - first.remainder;
      }

      return first.memberId - second.memberId;
    });

  const assignedCents = calculatedShares.reduce(
    (total, share) => total + share.cents,
    0,
  );

  for (let index = 0; index < totalCents - assignedCents; index += 1) {
    calculatedShares[index].cents += 1;
  }

  return {
    splits: calculatedShares
      .sort((first, second) => first.memberId - second.memberId)
      .map(({ memberId, cents }) => ({
        memberId,
        amount: cents / 100,
      })),
  };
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
  {
    amount,
    recipientMode,
    recipientMemberIds = [],
    splitMode = "even",
    recipientPercentages,
  },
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
    recipientIds.some(
      (memberId) => !Number.isInteger(memberId) || memberId < 1,
    ) ||
    hasOutsideMember
  ) {
    return {
      status: 400,
      error: "Choose one or more valid household roommates for this expense",
    };
  }

  if (!["even", "custom"].includes(splitMode)) {
    return {
      status: 400,
      error: "Choose an even or custom percentage split",
    };
  }

  if (splitMode === "custom") {
    const customSplit = buildPercentageSplits(
      amount,
      recipientIds,
      recipientPercentages,
    );

    if (customSplit.error) {
      return {
        status: 400,
        error: customSplit.error,
      };
    }

    return {
      members,
      splits: customSplit.splits,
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