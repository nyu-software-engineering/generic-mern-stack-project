import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { requireTrustedOrigin } from "./middleware/requireTrustedOrigin.js";
import { createApiRouter } from "./routes/index.js";

const defaultPublicDirectory = fileURLToPath(new URL("../public/", import.meta.url));
const defaultClientDirectory = fileURLToPath(new URL("../../front-end/dist/", import.meta.url));

// Optional paths let tests use isolated static files without changing the real build.
export function createApp({
  publicDirectory = defaultPublicDirectory,
  clientDirectory = defaultClientDirectory,
  config = { nodeEnv: "production", allowedOrigins: [] },
} = {}) {
  const app = express();
  const { nodeEnv, allowedOrigins, jwtSecret, trustProxyIp = "127.0.0.1" } = config;
  const production = nodeEnv === "production";
  app.locals.authConfig = { nodeEnv, allowedOrigins, jwtSecret };
  app.disable("x-powered-by");

  if (production) {
    app.set("trust proxy", trustProxyIp);
    app.use(helmet({
      strictTransportSecurity: false, // The current public HTTPS origin is an IP address.
      xFrameOptions: { action: "deny" },
      contentSecurityPolicy: {
        directives: {
          fontSrc: ["'self'"],
          frameAncestors: ["'none'"],
          imgSrc: ["'self'", "https:", "data:", "blob:"], // Uploads decode locally via blob URLs.
          styleSrc: ["'self'"],
        },
      },
    }));
  }

  app.use("/api/auth", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  if (!production) {
    app.use(cors({
      origin: allowedOrigins,
      credentials: true,
      allowedHeaders: ["Content-Type"],
    }));
  }
  app.use("/api", requireTrustedOrigin, createApiRouter(production));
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
