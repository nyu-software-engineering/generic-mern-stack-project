import mongoose from "mongoose";

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const toDay = date => date.toISOString().slice(0, 10);
const toShort = date => `${months[date.getUTCMonth()]} ${date.getUTCDate()}`;
const formatPrice = amount => `$${amount.toLocaleString("en-US")}`;

const listingSchema = new mongoose.Schema(
    {
        // String, like User._id (demo users are "user1", ...).
        ownerId: { type: String, ref: "User", required: true, index: true },
        title: { type: String, required: true, trim: true, maxlength: 100 },
        location: { type: String, required: true, trim: true, maxlength: 200 },
        price: { type: Number, required: true, min: 0 }, 
        startDate: { type: Date, required: true },
        endDate: { type: Date, required: true },
        description: { type: String, default: "", trim: true, maxlength: 2000 },

        photos: {
            type: [String],
            validate: { validator: photos => photos.length > 0, message: "At least one photo is required." },
        },
        active: { type: Boolean, default: true }, 
    },
    {
        timestamps: true,
        toJSON: {
            transform: (doc, ret) => ({
                id: ret._id.toString(),
                ownerId: ret.ownerId.toString(),
                title: ret.title,
                location: ret.location,
                price: formatPrice(ret.price),
                startDate: toDay(ret.startDate),
                endDate: toDay(ret.endDate),
                availability: `${toShort(ret.startDate)} – ${toShort(ret.endDate)}`,
                description: ret.description,
                photos: ret.photos,
                image: ret.photos[0],
                active: ret.active,
                createdAt: ret.createdAt,
                updatedAt: ret.updatedAt,
            }),
        },
    }
);

export default mongoose.models.Listing || mongoose.model("Listing", listingSchema);