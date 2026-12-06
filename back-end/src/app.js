import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { requireTrustedOrigin } from "./middleware/requireTrustedOrigin.js";
import apiRouter from "./routes/index.js";

const defaultPublicDirectory = fileURLToPath(new URL("../public/", import.meta.url));
const defaultClientDirectory = fileURLToPath(new URL("../../front-end/dist/", import.meta.url));

// Optional paths let tests use isolated static files without changing the real build.
export function createApp({
  publicDirectory = defaultPublicDirectory,
  clientDirectory = defaultClientDirectory,
  config = { nodeEnv: "production", allowedOrigins: [] },
} = {}) {
  const app = express();
  const { nodeEnv, allowedOrigins, jwtSecret } = config;
  app.locals.authConfig = { nodeEnv, allowedOrigins, jwtSecret };

  app.use("/api/auth", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  if (nodeEnv !== "production") {
    app.use(cors({
      origin: allowedOrigins,
      credentials: true,
      allowedHeaders: ["Content-Type"],
    }));
  }
  app.use("/api", requireTrustedOrigin, express.json(), apiRouter);
  app.use("/api", notFound);

  app.use("/static", express.static(publicDirectory));
  app.use("/static", notFound);

  const clientIndex = path.join(clientDirectory, "index.html");
  if (existsSync(clientIndex)) {
    app.use(express.static(clientDirectory));
    // React Router handles page navigation; missing assets still return a 404.
    app.get("/{*path}", (req, res, next) => {
      if (path.extname(req.path) || !req.accepts("html")) return next();
      res.sendFile(clientIndex);
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp();
