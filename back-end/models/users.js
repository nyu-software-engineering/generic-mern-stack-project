
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  tokenVersion: {
    type: Number,
    default: 0,
  },
  resetToken: String,
  resetTokenExpires: Date,
});

userSchema.methods.toClient = function () {
  return {
    username: this.username,
    email: this.email,
  };
};

export default mongoose.model('User', userSchema);
