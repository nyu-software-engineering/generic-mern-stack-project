import mongoose from "mongoose";
import { loadConfig } from "../config.js";

// The one database connection for the back end, set up for issue #162.
// The models import mongoose and declare their schemas only; they never
// open their own connections (docs/database-architecture.md, section
// 10). The server connects once at startup through this module, using
// the MongoDB URI the shared config already validates, and shutdown or
// test code disconnects through it as well.

// The URI the current connection was opened with. An open connection
// is only reused for that same URI. Asking for a different one is an
// error instead of a silent switch to another database.
let connectedUri = null;

export async function connectDatabase(uri = loadConfig().mongoUri) {
  if (mongoose.connection.readyState === 1) {
    if (connectedUri === uri) return mongoose.connection;
    throw new Error("Database is already connected");
  }
  try {
    await mongoose.connect(uri);
  } catch (error) {
    // Connection errors can carry the full MongoDB URI, credentials
    // included, so the caller gets one fixed message instead.
    throw new Error("Database connection failed");
  }
  connectedUri = uri;
  return mongoose.connection;
}

export async function disconnectDatabase() {
  connectedUri = null;
  await mongoose.disconnect();
}
