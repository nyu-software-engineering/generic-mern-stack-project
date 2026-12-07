import "dotenv/config";
import mongoose from "mongoose";
import { connectDb, seedUsers, seedListings, seedConversations } from "./db.js";

try {
    await connectDb();
    await seedUsers();
    await seedListings();
    await seedConversations();
    console.log("Seeded demo users and listings (password: password123).");
} catch (err) {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
