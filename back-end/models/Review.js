import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
    {
        targetUserId: {
            type: String,
            ref: "User",
            required: true,
            index: true,
        },
        authorUserId: {
            type: String,
            ref: "User",
            required: true,
            index: true,
        },
        author: {
            type: String,
            required: true,
            trim: true,
        },
        date: {
            type: String,
            required: true,
        },
        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: Number.isInteger,
        },
        text: {
            type: String,
            required: true,
            trim: true,
        },
        likes: {
            type: Number,
            default: 0,
            min: 0,
        },
        likedBy: {
            type: [String],
            default: [],
        },
    },
    {
        timestamps: true,
        id: false,
        toJSON: {
            transform(doc, ret) {
                ret.id = ret._id.toString();
                delete ret._id;
                delete ret.__v;
                return ret;
            },
        },
    }
);

export default mongoose.models.Review || mongoose.model("Review", reviewSchema);