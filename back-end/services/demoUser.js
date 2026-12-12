const bcrypt = require("bcryptjs");
const User = require("../models/User");
const localMembers = require("../mock-data/members.json");

const DEMO_EMAIL = "demo@splitlease.com";
const DEMO_PASSWORD = "password123";

// Makes sure the shared demo account (demo@splitlease.com / password123) exists in MongoDB,
// so graders and teammates can always log in. Does nothing if the account is already there.
// Returns true when it created the account.
const ensureDemoUser = async (UserModel = User) => {
  const existing = await UserModel.findOne({ email: DEMO_EMAIL }).lean();

  if (existing) {
    return false;
  }

  const demo = localMembers.find((member) => member.email === DEMO_EMAIL) || {};

  // keep the demo's usual member id 1 unless someone already registered with it
  const idTaken = await UserModel.findOne({ memberId: demo.id || 1 }).lean();
  const newest = await UserModel.findOne().sort({ memberId: -1 }).lean();
  const memberId = idTaken ? (newest ? newest.memberId : 0) + 1 : demo.id || 1;

  try {
    await UserModel.create({
      memberId,
      firstName: demo.first_name || "Demo",
      lastName: demo.last_name || "User",
      email: DEMO_EMAIL,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      householdIds: demo.household_ids || [],
    });
  } catch (error) {
    // 11000 = duplicate key: a teammate's server created it at the same moment, which is fine
    if (error.code === 11000) {
      return false;
    }
    throw error;
  }

  return true;
};

module.exports = { ensureDemoUser, DEMO_EMAIL };
