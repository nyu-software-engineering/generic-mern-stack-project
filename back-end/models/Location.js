import mongoose from "mongoose";

const locationSchema = new mongoose.Schema({
  _id: String,
  name: String,
  street: String,
  detail: String,
  city: String,
  zip: String,
  lat: Number,
  lon: Number,
  image: String,
});

export const Location =
  mongoose.models.location || mongoose.model("location", locationSchema);
