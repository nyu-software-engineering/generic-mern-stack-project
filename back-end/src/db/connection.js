import mongoose from "mongoose";
import { loadConfig } from "../config.js";

// The one database connection for the back end, set up for issue #162.
// The models import mongoose and declare their schemas only; they never
// open their own connections (docs/database-architecture.md, section
// 10). The server connects once at startup through this module, using
// the MongoDB URI the shared config already validates, and shutdown or
// test code disconnects through it as well.
export async function connectDatabase(uri = loadConfig().mongoUri) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
