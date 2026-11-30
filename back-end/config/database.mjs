import mongoose from "mongoose";

async function connectDB() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not defined");
  }

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: "jargonot",
  });
  console.log("MongoDB connected successfully");
}
export default connectDB;
