import { loadConfig } from "./config.js";
import { connectDatabase } from "./db/connection.js";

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

const server = app.listen(port, (error) => {
  if (error) {
    console.error("Unable to start Doin:", error.message);
    process.exitCode = 1;
    return;
  }
  console.log(`Doin API listening on port ${server.address().port}`);
});
