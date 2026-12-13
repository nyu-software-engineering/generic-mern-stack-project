import { expect } from "chai";
import request from "supertest";
import {
  assertTestConnection,
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  getTestDatabaseConfig
} from "../helpers/database.js";
import { createTestApp } from "../helpers/http.js";

describe("[Maurice] Database Integration", function () {
  this.timeout(30000);

  let connection;
  let TestModel;

  before(async () => {
    connection = await connectTestDatabase();

    const { default: mongoose } = await import("mongoose");

    const schema = new mongoose.Schema({
      _id: String,
      name: {
        type: String,
        required: true,
        unique: true,
      },
    });

    TestModel = connection.model(
      "InfrastructureTest",
      schema
    );

    await TestModel.init();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  after(async () => {
    try {
      if (connection?.readyState === 1) {
        await clearTestDatabase();
      }
    } finally {
      await disconnectTestDatabase();
    }
  });

  it("connects to the configured test database", () => {
    expect(connection.readyState).to.equal(1);

    expect(connection.name).to.equal(
      getTestDatabaseConfig().databaseName
    );
  });

  it("inserts and retrieves documents", async () => {
    await TestModel.create({
      _id: "test-1",
      name: "Test Document",
    });

    const document = await TestModel.findById("test-1");

    expect(document.name).to.equal("Test Document");
  });

  it("clears test documents", async () => {
    await TestModel.create({
      _id: "test-1",
      name: "Test Document",
    });

    await clearTestDatabase();

    expect(await TestModel.countDocuments()).to.equal(0);
  });

  it("preserves indexes during cleanup", async () => {
    const before = await TestModel.collection.indexes();

    await clearTestDatabase();

    const after = await TestModel.collection.indexes();

    expect(after).to.deep.equal(before);
  });

  it("rejects unverified database connections", () => {
    expect(() => assertTestConnection({}))
      .to.throw("No verified test database connection");
  });
    it("[Elize] returns ready when MongoDB is available", async () => {
    const response = await request(createTestApp())
      .get("/api/ready");

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal({ status: "ready" });
    expect(response.headers["cache-control"]).to.equal("no-store");
  });

  it("[Elize] returns 503 when the database ping fails", async () => {
    const originalAdmin = connection.db.admin;

    connection.db.admin = () => ({
      command: async () => {
        throw new Error("Database unavailable");
      },
    });

    try {
      const response = await request(createTestApp())
        .get("/api/ready");

      expect(response.status).to.equal(503);
      expect(response.body).to.deep.equal({ status: "not ready" });
    } finally {
      connection.db.admin = originalAdmin;
    }
  });

      it("[Elize] cancels a stalled database readiness request", async () => {
    const originalAdmin = connection.db.admin;
    let signal;

    connection.db.admin = () => ({
      command: async (_command, options) => {
        signal = options.signal;

        await new Promise((resolve, reject) => {
          signal.addEventListener("abort", () => {
            reject(signal.reason);
          }, { once: true });
        });
      },
    });

    try {
      const start = performance.now();

      const response = await request(createTestApp())
        .get("/api/ready")
        .timeout(3000);

      const elapsed = performance.now() - start;

      expect(signal.aborted).to.equal(true);
      expect(elapsed).to.be.at.least(1400);
      expect(elapsed).to.be.below(2500);
      expect(response.status).to.equal(503);
      expect(response.body).to.deep.equal({
        status: "not ready",
      });
    } finally {
      connection.db.admin = originalAdmin;
    }
  });
});