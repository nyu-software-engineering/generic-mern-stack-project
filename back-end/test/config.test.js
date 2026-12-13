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
      host: undefined,
      trustProxyIp: undefined,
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

  it("accepts explicit IPv4 and IPv6 listening addresses", () => {
    for (const host of ["127.0.0.1", "0.0.0.0", "::1", "::"]) {
      expect(validateConfig({ ...validEnv, APP_LISTEN_HOST: host }).host).to.equal(host);
    }
  });

  it("rejects invalid listening addresses", () => {
    for (const APP_LISTEN_HOST of ["", "localhost", "127.0.0.1:5000", "https://127.0.0.1", "[::1]", "0.0.0.0/0", " 127.0.0.1"]) {
      expect(() => validateConfig({ ...validEnv, APP_LISTEN_HOST })).to.throw("APP_LISTEN_HOST");
    }
  });

  it("accepts a single private IPv4 address for the production proxy peer", () => {
    const production = { ...validEnv, NODE_ENV: "production", APP_ALLOWED_ORIGINS: "https://doin.example.invalid" };
    for (const APP_TRUST_PROXY_IP of ["127.0.0.1", "10.10.0.1", "172.30.250.1", "192.168.1.1"]) {
      expect(validateConfig({ ...production, APP_TRUST_PROXY_IP }).trustProxyIp).to.equal(APP_TRUST_PROXY_IP);
    }
    for (const APP_TRUST_PROXY_IP of [
      "", "true", "1", "loopback", "localhost", "0.0.0.0", "127.0.0.2", "::1", "172.32.0.1",
      "169.254.0.1", "192.168.1.1/32", "10.10.0.1,10.10.0.2", " 10.10.0.1", "10.10.0.999",
    ]) {
      expect(() => validateConfig({ ...production, APP_TRUST_PROXY_IP })).to.throw("APP_TRUST_PROXY_IP");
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

  describe("[Maurice] Database Namespace Configuration", () => {
  it("rejects development configuration targeting a test database", () => {
    expect(() => validateConfig({
      ...validEnv,
      MONGODB_URI:
        "mongodb://localhost:27017/doin_test_maurice",
    })).to.throw("MONGODB_URI must not target a test database");
  });

  it("rejects test configuration targeting development data", () => {
    expect(() => validateConfig({
      ...validEnv,
      NODE_ENV: "test",
      TEST_MONGODB_URI:
        "mongodb://localhost:27017/doin_dev",
    })).to.throw("TEST_MONGODB_URI must target a doin_test database");
  });

  it("rejects different connection strings using a test namespace", () => {
    expect(() => validateConfig({
      ...validEnv,
      NODE_ENV: "test",
      MONGODB_URI:
        "mongodb://localhost:27017/doin_test_maurice?retryWrites=true",
      TEST_MONGODB_URI:
        "mongodb://localhost:27017/doin_test_maurice",
    })).to.throw("MONGODB_URI must not target a test database");
  });

  it("accepts separate development and test namespaces", () => {
    const config = validateConfig({
      ...validEnv,
      NODE_ENV: "test",
      MONGODB_URI:
        "mongodb://localhost:27017/doin_dev",
      TEST_MONGODB_URI:
        "mongodb://localhost:27017/doin_test_maurice",
    });

    expect(config.mongoUri).to.equal(
      "mongodb://localhost:27017/doin_test_maurice"
    );
  });
});
});
