const { expect } = require("chai");
const sinon = require("sinon");
const {
  loadHouseholdMembers,
  isHouseholdMember,
} = require("../services/householdMembers");

const makeUserModel = (users) => {
  const lean = sinon.stub().resolves(users);
  return { find: sinon.stub().returns({ lean }) };
};

const jane = { memberId: 4, firstName: "Jane", lastName: "Doe", householdIds: [101] };

describe("householdMembers", () => {
  it("loads a household's members from the User model", async () => {
    const UserModel = makeUserModel([jane]);
    const result = await loadHouseholdMembers("101", UserModel);

    expect(UserModel.find.calledOnceWith({ householdIds: 101 })).to.equal(true);
    expect(result).to.deep.equal([
      { id: 4, first_name: "Jane", last_name: "Doe", household_ids: [101] },
    ]);
  });

  it("returns an empty list without querying when the id is not a number", async () => {
    const UserModel = makeUserModel([jane]);
    const result = await loadHouseholdMembers(undefined, UserModel);

    expect(result).to.deep.equal([]);
    expect(UserModel.find.called).to.equal(false);
  });

  it("says yes for a member of the household", async () => {
    expect(await isHouseholdMember("4", 101, makeUserModel([jane]))).to.equal(true);
  });

  it("says no for someone outside the household", async () => {
    expect(await isHouseholdMember(2, 101, makeUserModel([jane]))).to.equal(false);
  });
});