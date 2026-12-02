import "dotenv/config";
import mongoose from "mongoose";
import { connectDb, seedUsers } from "./db.js";

try {
    await connectDb();
    await seedUsers();
    console.log("Seeded demo users (password: password123).");
} catch (err) {
    console.error("Seeding failed:", err.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
