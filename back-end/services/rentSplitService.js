// const localMembers = require("../mock-data/members.json");
const User = require("../models/User");
const RentSplit = require("../models/RentSplit");

// const loadMembers = async () => localMembers;
const loadMembers = async (householdId, UserModel = User) => {
  const users = await UserModel.find({ householdIds: householdId }).lean();

  return users.map((user) => ({
    id: user.memberId,
    first_name: user.firstName,
    last_name: user.lastName,
    household_ids: user.householdIds,
  }));
  
}


const toId = (value) =>
  Number.isInteger(Number(value)) ? Number(value) : null;

const isMoney = (value) => /^\d+(\.\d{1,2})?$/.test(String(value ?? "").trim());

const toCents = (value) => Math.round(Number(value) * 100);

const getHouseholdMembers = async (id, getMembers = loadMembers) => {
  const householdId = toId(id);

  if (householdId === null) {
    return {
      status: 400,
      error: "householdId must be a number",
    };
  }

  const allMembers = await getMembers(householdId);
  const members = allMembers
    .filter((member) => member.household_ids.includes(householdId))
    .sort((first, second) => first.id - second.id);

  if (members.length === 0) {
    return {
      status: 404,
      error: "Household not found",
    };
  }

  return { householdId, members };
};

const toMemberDto = (member) => ({
  id: member.id,
  firstName: member.first_name,
  lastName: member.last_name,
});

const toRentSplitDto = (householdId, totalRent, shares, members) => ({
  householdId,
  totalRent,
  shares: shares.map((share) => {
    const member = members.find(
      (currentMember) => currentMember.id === share.memberId,
    );

    return {
      memberId: share.memberId,
      name: member
        ? `${member.first_name} ${member.last_name}`
        : `Member #${share.memberId}`,
      amount: share.amount,
    };
  }),
});

const getRentSplitMembers = async (id, getMembers = loadMembers) => {
  const result = await getHouseholdMembers(id, getMembers);

  if (result.error) return result;

  return {
    members: result.members.map(toMemberDto),
  };
};

const getSavedRentSplit = async (
  id,
  getMembers = loadMembers,
  RentSplitModel = RentSplit,
) => {
  const household = await getHouseholdMembers(id, getMembers);

  if (household.error) return household;

  const savedSplit = await RentSplitModel.findOne({
    householdId: household.householdId,
  }).lean();

  return {
    members: household.members.map(toMemberDto),
    rentSplit: savedSplit
      ? toRentSplitDto(
          household.householdId,
          savedSplit.totalRent,
          savedSplit.shares,
          household.members,
        )
      : null,
  };
};

const createEvenShares = (totalCents, members) => {
  const baseShare = Math.floor(totalCents / members.length);
  const remainingCents = totalCents % members.length;

  return members.map((member, index) => ({
    memberId: member.id,
    amountInCents: baseShare + (index < remainingCents ? 1 : 0),
  }));
};

const calculateRentSplit = async (
  id,
  form = {},
  getMembers = loadMembers,
) => {
  const household = await getHouseholdMembers(id, getMembers);

  if (household.error) return household;

  const totalRent = String(form.totalRent ?? "").trim();

  if (!isMoney(totalRent) || Number(totalRent) <= 0) {
    return {
      errors: {
        totalRent:
          "Total rent must be a positive number with at most two decimal places",
      },
    };
  }

  const totalRentInCents = toCents(totalRent);
  const shares = Array.isArray(form.shares) ? form.shares : [];

  let calculatedShares;

  if (shares.length === 0) {
    calculatedShares = createEvenShares(totalRentInCents, household.members);
  } else {
    const expectedMemberIds = household.members.map((member) => member.id);
    const shareMemberIds = shares.map((share) => toId(share.memberId));

    const hasEveryMember =
      shares.length === expectedMemberIds.length &&
      new Set(shareMemberIds).size === expectedMemberIds.length &&
      expectedMemberIds.every((memberId) => shareMemberIds.includes(memberId));

    if (!hasEveryMember) {
      return {
        errors: {
          shares: "Each household member must have one rent share",
        },
      };
    }

    const hasInvalidAmount = shares.some(
      (share) =>
        !isMoney(share.amount) ||
        Number(share.amount) < 0,
    );

    if (hasInvalidAmount) {
      return {
        errors: {
          shares:
            "Each rent share must be a non-negative amount with at most two decimal places",
        },
      };
    }

    calculatedShares = shares
      .map((share) => ({
        memberId: toId(share.memberId),
        amountInCents: toCents(share.amount),
      }))
      .sort((first, second) => first.memberId - second.memberId);

    const sharesTotal = calculatedShares.reduce(
      (total, share) => total + share.amountInCents,
      0,
    );

    if (sharesTotal !== totalRentInCents) {
      return {
        errors: {
          shares: "Rent shares must add up to the total rent",
        },
      };
    }
  }

  return toRentSplitDto(
    household.householdId,
    totalRentInCents / 100,
    calculatedShares.map((share) => ({
      memberId: share.memberId,
      amount: share.amountInCents / 100,
    })),
    household.members,
  );
};

const saveRentSplit = async (
  id,
  form = {},
  getMembers = loadMembers,
  RentSplitModel = RentSplit,
) => {
  const result = await calculateRentSplit(id, form, getMembers);

  if (result.error || result.errors) {
    return result;
  }

  await RentSplitModel.findOneAndUpdate(
    { householdId: result.householdId },
    {
      $set: {
        totalRent: result.totalRent,
        shares: result.shares.map((share) => ({
          memberId: share.memberId,
          amount: share.amount,
        })),
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
    },
  );

  return result;
};

module.exports = {
  calculateRentSplit,
  getRentSplitMembers,
  getSavedRentSplit,
  loadMembers,
  saveRentSplit,
};