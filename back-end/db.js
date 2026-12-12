const mongoose = require("mongoose");

const connectToDatabase = async () => {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB Atlas");
};

module.exports = { connectToDatabase };