import { randomBytes } from "node:crypto";
import supertest from "supertest";
import { createApp } from "../../src/app.js";

const trustedOrigin = "http://127.0.0.1:5173";
const config = { nodeEnv: "test", allowedOrigins: [trustedOrigin], jwtSecret: randomBytes(32) };

export const createTestApp = (options) => createApp({ ...options, config });
export const app = createTestApp();
export const request = (app) => supertest.agent(app).set("Origin", trustedOrigin);
