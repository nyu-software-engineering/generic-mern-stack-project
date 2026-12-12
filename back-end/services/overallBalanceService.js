const User = require("../models/User");
const { loadHouseholdBalances } = require("./balanceService");

const loadOverallBalance = async (
  memberId,
  { UserModel = User, loadBalances = loadHouseholdBalances } = {},
) => {
  const id = Number(memberId);
  const user = await UserModel.findOne({ memberId: id }).lean();

  if (!user) {
    return { status: 404, error: "Account not found" };
  }

  const households = [];

  for (const householdId of user.householdIds || []) {
    const result = await loadBalances(householdId, id);

    if (result.error) continue;

    const mine = result.balances.find((balance) => balance.memberId === id);
    if (mine) households.push({ householdId, owes: mine.owes });
  }

  const cents = households.reduce((total, h) => total + Math.round(h.owes * 100), 0);

  return { memberId: id, owes: cents / 100, households };
};

module.exports = { loadOverallBalance };