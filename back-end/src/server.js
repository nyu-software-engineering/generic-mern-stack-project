import { loadConfig } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./db/connection.js";

const { port } = loadConfig();

// The routes read and write through the Mongoose models, so the server
// connects to MongoDB before it starts listening. A failed connection
// stops startup with a clear error instead of serving requests that
// cannot reach the database.
try {
  await connectDatabase();
} catch (error) {
  console.error("Unable to start Doin:", error.message);
  process.exit(1);
}

const { default: app } = await import("./app.js");

// Express 5 hands a failed bind to this callback as an error, so the
// error is handled before anything logs a successful start. A failed
// bind closes the database connection again on the way out.
const server = app.listen(port, async (error) => {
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
