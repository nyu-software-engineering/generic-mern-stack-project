import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { Agent } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { mock } from "node:test";
import request from "supertest";
import { createApp } from "../src/app.js";
import Session from "../src/models/Session.js";
import User from "../src/models/User.js";
import { mockOnboardingDatabase } from "./helpers/onboardingDb.js";

const origin = "https://doin.example.test";
const clientIp = "192.0.2.10";
const config = { nodeEnv: "production", allowedOrigins: [origin], jwtSecret: randomBytes(32) };
const credentials = { email: "security@example.test", password: "Security123!" };

function auth(client, endpoint, ip = clientIp) {
  return client.post(`/api/auth/${endpoint}`).set("Origin", origin)
    .set("X-Forwarded-For", ip).set("X-Forwarded-Proto", "https");
}

async function exhaust(client, endpoint, limit, ip) {
  for (let attempt = 0; attempt < limit; attempt++) {
    await auth(client, endpoint, ip).send({}).expect(400);
  }
}

describe("[Alpartun] Production HTTP security", () => {
  let client;

  beforeEach(() => {
    client = request(createApp({ config }));
  });

  afterEach(() => {
    mock.restoreAll();
    mock.timers.reset();
  });

  it("counts successful and failed attempts separately by endpoint and reports when a quota resets", async () => {
    mock.timers.enable({ apis: ["Date"], now: Math.floor(Date.now() / 1000) * 1000 });
    const db = mockOnboardingDatabase();
    const revoke = mock.method(Session.collection, "updateOne", async () => ({ matchedCount: 1 }));

    const registration = await auth(client, "register").send({ ...credentials, name: "Security Test" })
      .expect("Cache-Control", "no-store").expect("RateLimit-Policy", /^"register"; q=10; w=900(?:;|$)/)
      .expect("RateLimit", /^"register"; r=9; t=900$/).expect(201);
    const login = await auth(client, "login").send(credentials)
      .expect("Cache-Control", "no-store").expect("RateLimit-Policy", /^"login"; q=20; w=900(?:;|$)/)
      .expect("RateLimit", /^"login"; r=19; t=900$/).expect(200);
    for (const response of [registration, login]) {
      const [cookie] = response.headers["set-cookie"];
      const [sessionCookie, ...attributes] = cookie.split("; ");
      assert.equal(sessionCookie.split("=")[0], "__Host-doin_session");
      for (const attribute of ["Max-Age=604800", "Path=/", "HttpOnly", "Secure", "SameSite=Strict"]) {
        assert.ok(attributes.includes(attribute), `missing cookie attribute ${attribute}`);
      }
      assert.ok(!attributes.some((attribute) => attribute.startsWith("Domain=")));
      assert.equal(response.headers["retry-after"], undefined);
    }

    await exhaust(client, "login", 19);
    await auth(client, "register").send({}).expect("RateLimit", /^"register"; r=8;/).expect(400);
    await exhaust(client, "register", 8);
    mock.timers.tick(5000);

    for (const endpoint of ["login", "register"]) {
      const blocked = await auth(client, endpoint).send(credentials)
        .expect("Cache-Control", "no-store").expect("Retry-After", "895")
        .expect("RateLimit", `"${endpoint}"; r=0; t=895`).expect(429);
      assert.equal(blocked.body.error.code, "RATE_LIMITED");
      assert.match(blocked.body.error.message, /Too many .* attempts.*try again/i);
      assert.equal(blocked.headers["set-cookie"], undefined);
      assert.equal(blocked.headers["x-ratelimit-limit"], undefined);
    }

    const logout = await auth(client, "logout").set("Cookie", login.headers["set-cookie"][0].split(";")[0])
      .expect("Cache-Control", "no-store").expect(204);
    assert.equal(revoke.mock.callCount(), 1);
    assert.equal(revoke.mock.calls[0].arguments[0].userId, login.body.id);
    assert.match(logout.headers["set-cookie"][0], /^__Host-doin_session=; Path=\/; Expires=/);
    assert.equal(logout.headers.ratelimit, undefined);
    assert.equal(db.users.size, 1);

    mock.timers.tick(895000);
    await auth(client, "login").send(credentials).expect("RateLimit", /^"login"; r=19; t=900$/).expect(200);
  });

  it("rejects untrusted origins before counting and blocks limited requests before parsing or database work", async () => {
    const findUser = mock.method(User.collection, "findOne", async () => null);
    const insertUser = mock.method(User.collection, "insertOne", async () => assert.fail("unexpected user write"));
    for (const [endpoint, limit] of [["login", 20], ["register", 10]]) {
      const denied = await auth(client, endpoint).set("Origin", "https://other.example.test")
        .expect("Cache-Control", "no-store").expect(403);
      assert.equal(denied.body.error.code, "INVALID_ORIGIN");
      assert.equal(denied.headers.ratelimit, undefined);
      await exhaust(client, endpoint, limit);

      await auth(client, endpoint).type("json").send("{").expect(429);
      await auth(client, endpoint).send({ ...credentials, name: "Limited User" }).expect(429);
      await auth(client, endpoint).set("Origin", "null").expect(403);
    }
    assert.equal(findUser.mock.callCount(), 0);
    assert.equal(insertUser.mock.callCount(), 0);
  });

  it("uses separate stores for each app and the trusted proxy's IPv4 and IPv6 client addresses", async () => {
    await exhaust(client, "register", 10);
    await auth(client, "register").send({}).expect(429);
    await auth(client, "register", "192.0.2.20").send({}).expect(400);
    await auth(request(createApp({ config })), "register").send({}).expect(400);

    await exhaust(client, "register", 10, "2001:db8:1234:5600::1");
    await auth(client, "register", "2001:db8:1234:56ff::2").send({}).expect(429);
    await auth(client, "register", "2001:db8:1234:5700::1").send({}).expect(400);
  });

  it("keys direct requests from an untrusted peer by their socket address", async () => {
    // A real TCP peer on a different loopback address exercises the exact proxy allowlist.
    const direct = new Agent({ localAddress: "127.0.0.2" });
    try {
      for (let attempt = 0; attempt < 10; attempt++) {
        await auth(client, "register", `192.0.2.${attempt + 20}`).agent(direct).send({}).expect(400);
      }
      await auth(client, "register", "192.0.2.40").agent(direct).send({}).expect(429);
      await auth(client, "register").send({}).expect(400);
    } finally {
      direct.destroy();
    }
  });

  it("trusts only the configured production proxy peer for separate client quotas", async () => {
    const proxyAddress = "127.0.0.2";
    const proxy = new Agent({ localAddress: proxyAddress });
    const configured = request(createApp({ config: { ...config, trustProxyIp: proxyAddress } }));
    try {
      for (let attempt = 0; attempt < 10; attempt++) {
        await auth(configured, "register").agent(proxy).send({}).expect(400);
      }
      await auth(configured, "register").agent(proxy).send({}).expect(429);
      await auth(configured, "register", "192.0.2.20").agent(proxy).send({}).expect(400);

      for (let attempt = 0; attempt < 10; attempt++) {
        await auth(configured, "register", `192.0.2.${attempt + 20}`).send({}).expect(400);
      }
      await auth(configured, "register", "192.0.2.40").send({}).expect(429);
    } finally {
      proxy.destroy();
    }
  });

  it("leaves local and test runs without proxy trust, production CSP or auth quotas", async () => {
    for (const nodeEnv of ["development", "test"]) {
      const app = createApp({ config: { ...config, nodeEnv, trustProxyIp: "172.30.250.1" } });
      assert.equal(app.get("trust proxy"), false);
      const local = request(app);
      await exhaust(local, "register", 10);
      const response = await auth(local, "register").send({}).expect(400);
      assert.equal(response.headers.ratelimit, undefined);
      assert.equal(response.headers["content-security-policy"], undefined);
      assert.equal(response.headers["x-powered-by"], undefined);
      assert.equal(response.headers["access-control-allow-origin"], origin);
    }
  });

  it("sets enforcing production headers on the API, static files, deep links and errors", async () => {
    const clientDirectory = await mkdtemp(path.join(tmpdir(), "doin-security-"));
    try {
      await writeFile(path.join(clientDirectory, "index.html"), "<main>Test SPA</main>");
      await writeFile(path.join(clientDirectory, "app.js"), "console.log('app')");
      const production = request(createApp({ config, clientDirectory }));
      const responses = await Promise.all([
        production.get("/api/health").expect(200, { status: "ok" }),
        production.get("/static/images/event-default.svg").expect("Content-Type", /image\/svg/).expect(200),
        production.get("/app.js").expect("Content-Type", /javascript/).expect(200),
        production.get("/events/example").accept("html").expect(200, "<main>Test SPA</main>"),
        production.get("/api/missing").expect(404),
      ]);
      for (const { headers } of responses) {
        assert.equal(headers["x-powered-by"], undefined);
        assert.equal(headers["strict-transport-security"], undefined);
        assert.equal(headers["x-content-type-options"], "nosniff");
        assert.equal(headers["referrer-policy"], "no-referrer");
        assert.equal(headers["x-frame-options"], "DENY");
        assert.equal(headers["cross-origin-resource-policy"], "same-origin");
        const directives = Object.fromEntries(headers["content-security-policy"].split(";")
          .map((directive) => directive.split(" ")).map(([name, ...sources]) => [name, sources]));
        assert.deepEqual(directives["default-src"], ["'self'"]);
        assert.deepEqual(directives["script-src"], ["'self'"]);
        assert.deepEqual(directives["style-src"], ["'self'"]);
        assert.deepEqual(directives["img-src"], ["'self'", "https:", "data:", "blob:"]);
        assert.deepEqual(directives["frame-ancestors"], ["'none'"]);
      }
    } finally {
      await rm(clientDirectory, { recursive: true, force: true });
    }
  });
});
