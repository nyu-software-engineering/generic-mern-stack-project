import { expect } from "chai";
import { validateConfig } from "../src/config.js";

const developmentUri = "mongodb+srv://dev.example.invalid/doin_dev";
const testUri = "mongodb+srv://test.example.invalid/doin_test";
const jwtSecret = "aB".repeat(32);
const localOrigin = "http://localhost:5173";
const validEnv = {
  MONGODB_URI: developmentUri,
  JWT_SECRET: jwtSecret,
  APP_ALLOWED_ORIGINS: ` ${localOrigin} , https://doin.example.invalid `,
};

describe("[Alpartun] Backend configuration", () => {
  it("returns typed configuration with development defaults", () => {
    expect(validateConfig(validEnv)).to.deep.equal({
      nodeEnv: "development",
      port: 5000,
      mongoUri: developmentUri,
      jwtSecret: Buffer.from(jwtSecret, "hex"),
      allowedOrigins: [localOrigin, "https://doin.example.invalid"],
    });
  });

  it("accepts an ephemeral port and a standard MongoDB replica set URI", () => {
    const mongoUri = "mongodb://one.example.invalid:27017,two.example.invalid:27017/doin?replicaSet=rs";
    expect(validateConfig({ ...validEnv, MONGODB_URI: mongoUri, PORT: "0" }))
      .to.include({ mongoUri, port: 0 });
  });

  it("rejects invalid modes and ports", () => {
    expect(() => validateConfig({ ...validEnv, NODE_ENV: "staging" })).to.throw("NODE_ENV");
    for (const PORT of ["", "-1", "65536", "12.5", "0x50", "1e3"]) {
      expect(() => validateConfig({ ...validEnv, PORT })).to.throw("PORT");
    }
  });

  it("validates the development database scheme and host", () => {
    for (const MONGODB_URI of [undefined, "", "https://db.example.invalid/doin", "mongodb:///doin", "mongodb://:27017/doin"]) {
      expect(() => validateConfig({ ...validEnv, MONGODB_URI })).to.throw("MONGODB_URI");
    }
  });

  it("uses the configured test URI even when the development URI is also present", () => {
    expect(validateConfig({ ...validEnv, NODE_ENV: "test", TEST_MONGODB_URI: testUri }).mongoUri)
      .to.equal(testUri);
  });

  it("requires an explicit and distinct test database URI", () => {
    for (const TEST_MONGODB_URI of [undefined, "", developmentUri, "mongodb+srv://test.example.invalid/?retryWrites=true"]) {
      expect(() => validateConfig({ ...validEnv, NODE_ENV: "test", TEST_MONGODB_URI }))
        .to.throw("TEST_MONGODB_URI");
    }
  });

  it("can validate test configuration without a development database URI", () => {
    expect(validateConfig({ ...validEnv, NODE_ENV: "test", MONGODB_URI: undefined, TEST_MONGODB_URI: testUri }).mongoUri)
      .to.equal(testUri);
  });

  it("rejects missing and malformed JWT secrets", () => {
    for (const JWT_SECRET of [undefined, "", "a".repeat(63), "a".repeat(65), "g".repeat(64), `${jwtSecret}\n`]) {
      expect(() => validateConfig({ ...validEnv, JWT_SECRET })).to.throw("JWT_SECRET");
    }
  });

  it("rejects malformed and noncanonical trusted origins", () => {
    for (const APP_ALLOWED_ORIGINS of [
      undefined, "", "*", "null", "ftp://doin.example.invalid", "https://*.example.invalid",
      "https://doin.example.invalid/", "https://doin.example.invalid/path", "https://doin.example.invalid?x=1",
      "https://doin.example.invalid#x", "https://name@doin.example.invalid", "https://doin.example.invalid:443",
      `${localOrigin},`,
    ]) {
      expect(() => validateConfig({ ...validEnv, APP_ALLOWED_ORIGINS })).to.throw("APP_ALLOWED_ORIGINS");
    }
  });

  it("requires HTTPS for every production origin", () => {
    const production = { ...validEnv, NODE_ENV: "production" };
    expect(() => validateConfig(production)).to.throw("HTTPS");
    expect(validateConfig({ ...production, APP_ALLOWED_ORIGINS: "https://doin.example.invalid" }).allowedOrigins)
      .to.deep.equal(["https://doin.example.invalid"]);
  });

  it("reports the setting without including the rejected value", () => {
    const invalidValue = "synthetic-value-to-redact";
    expect(() => validateConfig({ ...validEnv, JWT_SECRET: invalidValue }))
      .to.throw("JWT_SECRET").and.have.property("message").that.does.not.include(invalidValue);
    expect(() => validateConfig({ ...validEnv, MONGODB_URI: `invalid://${invalidValue}@example.invalid` }))
      .to.throw("MONGODB_URI").and.have.property("message").that.does.not.include(invalidValue);
  });
});
