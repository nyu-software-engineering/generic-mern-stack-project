const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    // numeric id so other collections (expenses, assets) can keep using number member ids
    memberId: {
      type: Number,
      required: true,
      unique: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: 50,
      default: "",
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // only the bcrypt hash is stored, never the plain password
    passwordHash: {
      type: String,
      required: true,
    },
    householdIds: {
      type: [Number],
      default: [],
    },
    // preferred payment handles shown to roommates when they settle up
    venmoHandle: {
      type: String,
      trim: true,
      maxlength: 31,
      default: "",
    },
    zelleHandle: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    // forgot password: only a hash of the one-time reset token is saved, plus when it stops working
    resetTokenHash: {
      type: String,
      default: null,
    },
    resetTokenExpires: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
