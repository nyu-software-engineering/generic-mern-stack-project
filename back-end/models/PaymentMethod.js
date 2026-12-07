import mongoose from "mongoose";

const paymentMethodSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        brand: { type: String, required: true, trim: true },
        last4: { type: String, required: true, match: /^\d{4}$/ },
        expMonth: { type: Number, required: true, min: 1, max: 12 },
        expYear: { type: Number, required: true },
        isDefault: { type: Boolean, default: false },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (doc, ret) => ({
                id: ret._id.toString(),
                brand: ret.brand,
                last4: ret.last4,
                expMonth: ret.expMonth,
                expYear: ret.expYear,
                isDefault: ret.isDefault,
            }),
        },
    }
);

export default mongoose.models.PaymentMethod || mongoose.model("PaymentMethod", paymentMethodSchema);