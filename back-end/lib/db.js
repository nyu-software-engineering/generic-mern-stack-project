import mongoose from "mongoose";

function panic() {
  throw new Error("DB URL not set");
}

export async function connect() {
  const DB_URL = process.env.DB_URL;
  if (!DB_URL) panic();

  await mongoose.connect(DB_URL);
}
