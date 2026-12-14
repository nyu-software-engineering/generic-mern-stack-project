const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { signToken } = require("../utils/token");

const SALT_ROUNDS = 10;

const toUserDto = (user) => ({
  id: user.memberId,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  householdIds: user.householdIds || [],
  venmoHandle: user.venmoHandle || "",
  zelleHandle: user.zelleHandle || "",
});

// Checks the email and password against the accounts saved in MongoDB.
// Returns the user (never the password hash), or null if the email or password is wrong.
const loginUser = async (email, password, UserModel = User) => {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();

  const user = await UserModel.findOne({ email: normalizedEmail }).lean();

  if (!user) {
    return null;
  }

  const passwordMatches = await bcrypt.compare(String(password || ""), user.passwordHash);

  if (!passwordMatches) {
    return null;
  }

  return toUserDto(user);
};

// Looks up the logged-in user by the id stored in their JWT.
// Returns the user, or null if the account no longer exists.
const getUserById = async (id, UserModel = User) => {
  const user = await UserModel.findOne({ memberId: Number(id) }).lean();

  return user ? toUserDto(user) : null;
};

// Saves a new account to MongoDB. The form is already checked by registerValidators,
// so this only makes sure the email is free, hashes the password and stores the user.
// Returns { errors, emailTaken } when the email is used, or { user, token } for the new account.
const registerUser = async (form = {}, UserModel = User) => {
  const name = String(form.name || "").trim();
  const email = String(form.email || "")
    .trim()
    .toLowerCase();

  const existing = await UserModel.findOne({ email }).lean();

  if (existing) {
    return {
      errors: { email: "An account with this email already exists" },
      emailTaken: true,
    };
  }

  // next numeric member id, so other collections can keep pointing at members by number
  const newest = await UserModel.findOne().sort({ memberId: -1 }).lean();
  const memberId = (newest ? newest.memberId : 0) + 1;

  const [firstName, ...otherNames] = name.split(/\s+/);
  const passwordHash = await bcrypt.hash(String(form.password), SALT_ROUNDS);

  const saved = await UserModel.create({
    memberId,
    firstName,
    lastName: otherNames.join(" "),
    email,
    passwordHash,
    householdIds: [],
  });

  const user = toUserDto(saved);

  return { user, token: signToken(user) };
};

module.exports = {
  loginUser,
  registerUser,
  getUserById,
  toUserDto,
};
