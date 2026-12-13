import { json, Router } from "express";
import mongoose from "mongoose";
import { createAuthRouter } from "./auth.js";
import connectionsRouter from "./connections.js";
import eventCreationRouter from "./eventCreation.js";
import eventManagementRouter from "./eventManagement.js";
import eventsRouter from "./events.js";
import interestsRouter from "./interests.js";
import participationRouter from "./participation.js";
import usersRouter, { profilesRouter } from "./users.js";

export function createApiRouter(limitAuthentication) {
  const router = Router();

  // The auth routes parse JSON after their rate limiter. Other API routes share this parser.
  router.use("/auth", createAuthRouter(limitAuthentication));
  router.use(json());
  router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

    router.get("/ready", async (_req, res) => {
    res.set("Cache-Control", "no-store");

    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ status: "not ready" });
    }

    try {
      await mongoose.connection.db.admin().command(
        { ping: 1 },
        { signal: AbortSignal.timeout(1500) }
      );

      return res.json({ status: "ready" });
    } catch {
      return res.status(503).json({ status: "not ready" });
    }
  });

  // Mount feature routers here as their tasks are implemented (paths omit /api).
  router.use(interestsRouter);
  router.use("/users", usersRouter);
  router.use("/profiles", profilesRouter);
  router.use(connectionsRouter);
  router.use(eventManagementRouter);

  // Event discovery and event details (#104).
  router.use("/events", eventsRouter);

  // Event creation (#105).
  router.use(eventCreationRouter);

  // RSVP, leave event, and My Events (#110).
  router.use(participationRouter);
  return router;
}
