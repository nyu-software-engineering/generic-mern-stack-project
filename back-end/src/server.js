import { loadConfig } from "./config.js";

const { port } = loadConfig();
const { default: app } = await import("./app.js");

const server = app.listen(port, (error) => {
  if (error) {
    console.error("Unable to start Doin:", error.message);
    process.exitCode = 1;
    return;
  }
  console.log(`Doin API listening on port ${server.address().port}`);
});
