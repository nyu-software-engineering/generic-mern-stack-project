import mongoose from "mongoose";

const savedListSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  listingIds: { type: [Number], default: [] },
});

export default mongoose.model("SavedList", savedListSchema);