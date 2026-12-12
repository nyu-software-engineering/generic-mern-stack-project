const sinon = require("sinon");
const User = require("../../models/User");
const mockMembers = require("../../mock-data/members.json");

const stubUsersFromMockData = () =>
  sinon.stub(User, "find").callsFake(({ householdIds }) => ({
    lean: async () =>
      mockMembers
        .filter((m) => m.household_ids.includes(householdIds))
        .map((m) => ({
          memberId: m.id,
          firstName: m.first_name,
          lastName: m.last_name,
          householdIds: m.household_ids,
        })),
  }));

module.exports = { stubUsersFromMockData };