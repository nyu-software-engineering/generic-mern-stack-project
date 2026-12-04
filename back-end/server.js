import "dotenv/config";
import app from "./app.js";
import { connectDb } from "./db.js";

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET is not set. Add it to back-end/.env.");
    process.exit(1);
}

try {
    await connectDb();
    console.log("MongoDB connected");

    app.listen(PORT, () => {
        console.log("Server running on port:", PORT);
    });
} catch (error) {
    console.error("Backend startup failed:", error.name);
    process.exitCode = 1;
}