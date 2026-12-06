import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./db/connection.js";
import ConnectionRequest from "./models/ConnectionRequest.js";
import User from "./models/User.js";

const config = loadConfig();

// The routes read and write through the Mongoose models, so the server
// connects to MongoDB before it starts listening. A failed connection
// stops startup with a clear error instead of serving requests that
// cannot reach the database.
try {
  await connectDatabase(config.mongoUri);
  // Registration relies on the unique email index being ready before accepting requests.
  await User.init().catch(() => {
    throw new Error("User indexes failed to initialize");
  });
  await ConnectionRequest.init().catch(() => {
  throw new Error(
    "ConnectionRequest indexes failed to initialize");
  });
} catch (error) {
  console.error("Unable to start Doin:", error.message);
  process.exit(1);
}

// Express 5 hands a failed bind to this callback as an error, so the
// error is handled before anything logs a successful start. A failed
// bind closes the database connection again on the way out.
const server = createApp({ config }).listen(config.port, async (error) => {
  if (error) {
    console.error("Unable to start Doin:", error.message);
    await disconnectDatabase();
    process.exit(1);
  }
  console.log(`Doin API listening on port ${server.address().port}`);
});

// Shutdown waits for the HTTP server to finish closing before the
// database connection is disconnected.
async function shutDown() {
  await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
  process.exit(0);
}

process.on("SIGINT", shutDown);
process.on("SIGTERM", shutDown);
