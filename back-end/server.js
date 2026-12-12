#!/usr/bin/env node

require("dotenv").config();

const app = require("./app");
const { connectToDatabase } = require("./db");
const { ensureDemoUser } = require("./services/demoUser");

const port = process.env.PORT || 3000;

const start = async () => {
  await connectToDatabase();

  // keep demo@splitlease.com / password123 working for demos and grading
  if (await ensureDemoUser()) {
    console.log("Created the demo account demo@splitlease.com");
  }

  const listener = app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });

  return listener;
};

if (require.main === module) {
  start().catch((error) => {
    console.error("Could not start server:", error.message);
    process.exit(1);
  });
}

module.exports = { start };
