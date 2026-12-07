import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "./models/User.js";
import Listing from "./models/Listing.js";
import demoListings from "./data/listings.js";
import demoUsers from "./data/users.js";
import Conversation from "./models/Conversation.js";
import demoConversations from "./data/conversationsMockData.js";

export function connectDb() {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is not set. Add it to back-end/.env.");
    }
    return mongoose.connect(process.env.MONGODB_URI);
}

// Every demo account uses this password.
const DEMO_PASSWORD_HASH = bcrypt.hashSync("password123", 10);

// Replace the users collection with the demo users.
export async function seedUsers() {
    await User.deleteMany({});
    await User.insertMany(
        demoUsers.map(({ id, ...rest }) => ({ ...rest, _id: id, password: DEMO_PASSWORD_HASH }))
    );
}

// Replace the listings collection with the demo listings. Ids are fixed
// ("...0001") so links and tests can refer to them.
export async function seedListings() {
    await Listing.deleteMany({});
    await Listing.insertMany(
        demoListings.map(({ id, image, availability, price, ...rest }) => ({
            ...rest,
            _id: String(id).padStart(24, "0"),
            price: Number(String(price).replace(/[^0-9.]/g, "")),
            photos: rest.photos || [image],
        }))
    );
}

export async function seedConversations() {
    await Conversation.deleteMany({});
    await Conversation.insertMany(demoConversations);
}
