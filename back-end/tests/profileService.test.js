const { expect } = require("chai")
const { updateProfile } = require("../services/profileService")

// fake User model backed by a plain array, so the tests never touch the real database
const makeUserModel = () => {
  const users = [
    {
      memberId: 1,
      firstName: "Ana",
      lastName: "Lopez",
      email: "ana@example.com",
      passwordHash: "secret-hash",
      householdIds: [1],
      venmoHandle: "",
      zelleHandle: "",
    },
  ]

  return {
    users,
    calls: [],
    findOneAndUpdate(filter, change, options) {
      this.calls.push({ filter, change, options })
      const user = users.find((u) => u.memberId === filter.memberId)
      if (user) Object.assign(user, change.$set)
      return { lean: async () => (user ? { ...user } : null) }
    },
  }
}

describe("profileService.updateProfile", () => {
  it("saves a new name and returns the updated user", async () => {
    const UserModel = makeUserModel()

    const user = await updateProfile(1, { firstName: "Anna", lastName: "Lopez-Diaz" }, UserModel)

    expect(user.firstName).to.equal("Anna")
    expect(user.lastName).to.equal("Lopez-Diaz")
    expect(UserModel.users[0].firstName).to.equal("Anna")
  })

  it("saves the Venmo and Zelle handles", async () => {
    const UserModel = makeUserModel()

    const user = await updateProfile(1, { venmoHandle: "ana-lopez", zelleHandle: "ana@example.com" }, UserModel)

    expect(user.venmoHandle).to.equal("ana-lopez")
    expect(user.zelleHandle).to.equal("ana@example.com")
  })

  it("removes the @ from Venmo usernames and trims spaces", async () => {
    const UserModel = makeUserModel()

    await updateProfile(1, { venmoHandle: "  @ana-lopez " }, UserModel)

    expect(UserModel.users[0].venmoHandle).to.equal("ana-lopez")
  })

  it("lets the user clear a payment handle", async () => {
    const UserModel = makeUserModel()
    UserModel.users[0].venmoHandle = "ana-lopez"

    const user = await updateProfile(1, { venmoHandle: "" }, UserModel)

    expect(user.venmoHandle).to.equal("")
  })

  it("only changes the fields the profile page is allowed to edit", async () => {
    const UserModel = makeUserModel()

    await updateProfile(1, { firstName: "Anna", email: "hacker@example.com", passwordHash: "x", householdIds: [9] }, UserModel)

    expect(UserModel.calls[0].change).to.deep.equal({ $set: { firstName: "Anna" } })
    expect(UserModel.users[0].email).to.equal("ana@example.com")
  })

  it("never returns the password hash", async () => {
    const user = await updateProfile(1, { firstName: "Anna" }, makeUserModel())

    expect(user).to.not.have.property("passwordHash")
  })

  it("looks the user up by member id and runs the schema checks", async () => {
    const UserModel = makeUserModel()

    await updateProfile("1", { firstName: "Anna" }, UserModel)

    expect(UserModel.calls[0].filter).to.deep.equal({ memberId: 1 })
    expect(UserModel.calls[0].options).to.include({ new: true, runValidators: true })
  })

  it("returns null when the account no longer exists", async () => {
    const user = await updateProfile(99, { firstName: "Ghost" }, makeUserModel())

    expect(user).to.equal(null)
  })
})
