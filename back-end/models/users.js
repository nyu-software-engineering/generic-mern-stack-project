import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  displayName: { type: String, default: '', trim: true, maxlength: 80 },
  comparisonHotelIds: { type: [String], default: [] },
  passwordHash: { type: String, required: true },
  resetToken: String,
  resetTokenExpires: Date,
});

userSchema.methods.toClient = function () {
  return { username: this.username, email: this.email };
};

export default mongoose.model('User', userSchema);
