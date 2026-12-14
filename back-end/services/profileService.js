const User = require("../models/User");
const { toUserDto } = require("./authService");

// the only fields a user can change from the profile page
const EDITABLE_FIELDS = ["firstName", "lastName", "venmoHandle", "zelleHandle"];

// Saves the profile changes for the logged-in user in MongoDB.
// Returns the updated user, or null when the account no longer exists.
const updateProfile = async (memberId, changes = {}, UserModel = User) => {
  const update = {};

  EDITABLE_FIELDS.forEach((field) => {
    if (changes[field] !== undefined) {
      update[field] = String(changes[field]).trim();
    }
  });

  // keep Venmo usernames in one format, without the leading @
  if (update.venmoHandle !== undefined) {
    update.venmoHandle = update.venmoHandle.replace(/^@/, "");
  }

  const user = await UserModel.findOneAndUpdate(
    { memberId: Number(memberId) },
    { $set: update },
    { new: true, runValidators: true },
  ).lean();

  return user ? toUserDto(user) : null;
};

module.exports = { updateProfile, EDITABLE_FIELDS };
