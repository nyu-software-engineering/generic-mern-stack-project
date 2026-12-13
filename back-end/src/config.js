import { isIP, isIPv4 } from "node:net";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const mongoUriPattern = /^mongodb(\+srv)?:\/\/(?:[^/?#@\s]+@)?([^/?#@\s]+)(?:\/([^/?#\s]+)?)?(?:\?[^#\s]*)?$/;
const mongoHostPattern = /^(?:[\w.%-]+|\[[\da-f:.]+\])(?::\d+)?$/i;
const privateIpv4Prefix = /^(?:10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/;

function validateMongoUri(value, name, requireDatabase = false) {
  const match = mongoUriPattern.exec(value ?? "");
  if (!match) throw new Error(`${name} must be a MongoDB URI with a host.`);

  const [, srv, authority, database] = match;
  if (authority.split(",").some((host) => !mongoHostPattern.test(host)) || (srv && /[:,]/.test(authority))) {
    throw new Error(`${name} must be a MongoDB URI with a valid host list.`);
  }
  if (requireDatabase && !database) {
    throw new Error(`${name} must explicitly name the test database.`);
  }
  return database;
}

export function validateConfig(env) {
  const nodeEnv = env.NODE_ENV ?? "development";
  if (!["development", "test", "production"].includes(nodeEnv)) {
    throw new Error("NODE_ENV must be development, test, or production.");
  }

  const portValue = env.PORT ?? "5000";
  const port = Number(portValue);
  if (!/^\d+$/.test(portValue) || port > 65535) {
    throw new Error("PORT must be a decimal integer between 0 and 65535.");
  }

  const host = env.APP_LISTEN_HOST;
  if (host !== undefined && !isIP(host)) {
    throw new Error("APP_LISTEN_HOST must be an IPv4 or IPv6 address.");
  }

  const trustProxyIp = env.APP_TRUST_PROXY_IP;
  if (trustProxyIp !== undefined && trustProxyIp !== "127.0.0.1"
    && !(isIPv4(trustProxyIp) && privateIpv4Prefix.test(trustProxyIp))) {
    throw new Error("APP_TRUST_PROXY_IP must be 127.0.0.1 or one private IPv4 address.");
  }

  const testDatabasePattern =
  /^doin_test(?:_[a-zA-Z0-9_-]+)?$/;

if (nodeEnv !== "test" || env.MONGODB_URI) {
  const developmentDatabase = validateMongoUri(
    env.MONGODB_URI,
    "MONGODB_URI"
  );

  if (
    testDatabasePattern.test(
      decodeURIComponent(developmentDatabase ?? "").toLowerCase()
    )
  ) {
    throw new Error(
      "MONGODB_URI must not target a test database."
    );
  }
}

if (nodeEnv === "test" || env.TEST_MONGODB_URI) {
  const testDatabase = validateMongoUri(
    env.TEST_MONGODB_URI,
    "TEST_MONGODB_URI",
    true
  );

  if (!testDatabasePattern.test(testDatabase)) {
    throw new Error(
      "TEST_MONGODB_URI must target a doin_test database."
    );
  }
}
  const mongoUri = nodeEnv === "test" ? env.TEST_MONGODB_URI : env.MONGODB_URI;

  if (!/^[\da-f]{64}$/i.test(env.JWT_SECRET ?? "")) {
    throw new Error("JWT_SECRET must contain exactly 64 hexadecimal characters.");
  }
  const jwtSecret = Buffer.from(env.JWT_SECRET, "hex");

  const allowedOrigins = (env.APP_ALLOWED_ORIGINS ?? "").split(",").map((origin) => origin.trim());
  for (const origin of allowedOrigins) {
    const url = URL.parse(origin);
    const validProtocol = url?.protocol === "https:" || (nodeEnv !== "production" && url?.protocol === "http:");
    if (!validProtocol || origin !== url.origin || origin.includes("*")) {
      const protocols = nodeEnv === "production" ? "HTTPS" : "HTTP or HTTPS";
      throw new Error(`APP_ALLOWED_ORIGINS must be a comma-separated list of exact ${protocols} origins.`);
    }
  }

  return { nodeEnv, port, host, trustProxyIp, mongoUri, jwtSecret, allowedOrigins };
}

export function loadConfig() {
  const { error } = dotenv.config({ path: envPath, quiet: true, debug: false, override: false });
  if (error && error.code !== "ENOENT") {
    throw new Error("Unable to read back-end/.env.");
  }
  return validateConfig(process.env);
}
