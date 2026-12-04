import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "./models/User.js";
import demoUsers from "./data/users.js";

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
