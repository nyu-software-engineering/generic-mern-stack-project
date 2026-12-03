import mongoose from "mongoose";

const paymentMethodSchema = new mongoose.Schema(
    {
        id: { type: String, required: true },
        type: { type: String, default: "Card" },
        label: String,
        last4: String,
        expiry: { type: String, default: "" },
        isDefault: { type: Boolean, default: false },
    },
    { _id: false, id: false }
);

const userSchema = new mongoose.Schema(
    {
        // String ids so the demo users can keep "user1", "user2", ... (other data refers to them).
        _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        password: { type: String, required: true },
        bio: { type: String, default: "" },
        school: { type: String, default: "" },
        city: { type: String, default: "" },
        photo: { type: String, default: "" },
        verifications: {
            eduEmail: { type: Boolean, default: false },
            govId: { type: Boolean, default: false },
            phone: { type: Boolean, default: false },
        },
        savedListingIds: { type: [Number], default: [] },
        paymentMethods: { type: [paymentMethodSchema], default: [] },
    },
    {
        id: false,
        toJSON: {
            // JSON sent to the frontend: `id` instead of `_id`, and never the password.
            transform(doc, ret) {
                ret.id = ret._id;
                delete ret._id;
                delete ret.__v;
                delete ret.password;
                return ret;
            },
        },
    }
);

export default mongoose.models.User || mongoose.model("User", userSchema);
