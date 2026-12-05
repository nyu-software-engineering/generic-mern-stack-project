import mongoose from "mongoose";
import { loadConfig } from "../config.js";

// The one database connection for the back end, set up for issue #162.
// The models import mongoose and declare their schemas only; they never
// open their own connections (docs/database-architecture.md, section
// 10). The server connects once at startup through this module, using
// the MongoDB URI the shared config already validates, and shutdown or
// test code disconnects through it as well.

// The URI the current connection was opened with. Asking for a
// different URI closes the old connection first instead of silently
// reusing it for the wrong database.
let connectedUri = null;

// Connection errors can carry the full MongoDB URI, credentials
// included, so any error this module passes on has the address hidden.
function hideConnectionAddress(text) {
  return String(text).replace(/mongodb(\+srv)?:\/\/\S+/g, "mongodb$1://***");
}

export async function connectDatabase(uri = loadConfig().mongoUri) {
  if (mongoose.connection.readyState === 1) {
    if (connectedUri === uri) return mongoose.connection;
    await disconnectDatabase();
  }
  try {
    await mongoose.connect(uri);
  } catch (error) {
    throw new Error(hideConnectionAddress(error.message));
  }
  connectedUri = uri;
  return mongoose.connection;
}

export async function disconnectDatabase() {
  connectedUri = null;
  await mongoose.disconnect();
}
