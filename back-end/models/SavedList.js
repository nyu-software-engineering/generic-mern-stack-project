import mongoose from "mongoose";

const savedListSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  listingIds: {
    type: [mongoose.Schema.Types.ObjectId],
    ref: "Listing",
    default: [],
  },
});


export default mongoose.model("SavedList", savedListSchema);