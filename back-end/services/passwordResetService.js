const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const SALT_ROUNDS = 10;
const RESET_LINK_MINUTES = 30;

// the database only keeps a hash of the token, so a leaked database cannot be used to reset passwords
const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

const makeToken = () => crypto.randomBytes(32).toString("hex");

// Creates a one-time reset token for the account with this email.
// Returns { token, firstName } to build the reset link, or null when no account has that email.
const requestPasswordReset = async (
  email,
  { UserModel = User, now = () => new Date(), createToken = makeToken } = {},
) => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail }).lean();

  if (!user) {
    return null;
  }

  const token = createToken();
  const expires = new Date(now().getTime() + RESET_LINK_MINUTES * 60 * 1000);

  await UserModel.updateOne(
    { memberId: user.memberId },
    { $set: { resetTokenHash: hashToken(token), resetTokenExpires: expires } },
  );

  return { token, firstName: user.firstName };
};

// Saves the new password when the reset token is right and has not expired, then makes the token unusable.
// Returns { ok: true }, or { error } when the link is wrong, already used or too old.
const resetPassword = async (
  token,
  newPassword,
  { UserModel = User, now = () => new Date() } = {},
) => {
  const user = await UserModel.findOne({
    resetTokenHash: hashToken(token),
    resetTokenExpires: { $gt: now() },
  }).lean();

  if (!user) {
    return { error: "This reset link is invalid or has expired. Ask for a new one." };
  }

  await UserModel.updateOne(
    { memberId: user.memberId },
    {
      $set: {
        passwordHash: await bcrypt.hash(String(newPassword), SALT_ROUNDS),
        resetTokenHash: null,
        resetTokenExpires: null,
      },
    },
  );

  return { ok: true };
};

module.exports = { requestPasswordReset, resetPassword, hashToken, RESET_LINK_MINUTES };
