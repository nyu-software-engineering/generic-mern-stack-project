import { mock } from "node:test";
import { randomUUID } from "node:crypto";

import User from "../../src/models/User.js";
import Session from "../../src/models/Session.js";
import ConnectionRequest from "../../src/models/ConnectionRequest.js";

import { seeds } from "../../src/data/seeds.js";

import {
  signSessionToken,
  SESSION_LIFETIME_SECONDS,
} from "../../src/shared/jwt.js";

export function mockConnectionsDatabase(app) {
  const users = new Map();
  const sessions = new Map();
  const relationships = new Map();
  const mocks = [];

  for (const seed of seeds.users) {
    const { id, ...fields } = seed;

    users.set(id, {
      _id: id,
      ...structuredClone(fields),
      credentials: {
        salt: "test-salt",
        hash: "test-hash",
      },
    });
  }

  function stub(target, method, implementation) {
    const mocked = mock.method(
      target,
      method,
      implementation
    );

    mocks.push(mocked);

    return mocked;
  }

  function matches(record, filter) {
    return Object.entries(filter).every(
      ([field, value]) => {
        if (field === "$or") {
          return value.some((condition) =>
            matches(record, condition)
          );
        }

        if (
          value &&
          typeof value === "object" &&
          "$in" in value
        ) {
          return value.$in.includes(record[field]);
        }

        return record[field] === value;
      }
    );
  }

  function matchingRelationships(filter) {
    return [...relationships.values()].filter(
      (record) => matches(record, filter)
    );
  }

  function hydrate(record) {
    return record
      ? ConnectionRequest.hydrate(
          structuredClone(record)
        )
      : null;
  }

  // User database operations.

  stub(User, "findById", (id) => ({
    select: async () => {
      const user = users.get(id);

      return user
        ? User.hydrate(structuredClone(user))
        : null;
    },
  }));

  stub(User, "exists", async (filter) => {
    const user = users.get(filter._id);

    return user ? { _id: user._id } : null;
  });

  stub(User, "find", async (filter) => {
    return [...users.values()]
      .filter((record) => matches(record, filter))
      .map((record) =>
        User.hydrate(structuredClone(record))
      );
  });

  // Session database operations.

  stub(Session, "findOne", async (filter) => {
    const session = sessions.get(filter._id);

    if (
      !session ||
      session.userId !== filter.userId
    ) {
      return null;
    }

    return structuredClone(session);
  });

  // ConnectionRequest database operations.

  stub(ConnectionRequest, "findOne", async (filter) => {
    return hydrate(
      matchingRelationships(filter)[0]
    );
  });

  stub(ConnectionRequest, "findById", async (id) => {
    return hydrate(relationships.get(id));
  });

  stub(ConnectionRequest, "find", async (filter) => {
    return matchingRelationships(filter).map(hydrate);
  });

  stub(ConnectionRequest, "create", async (fields) => {
    const request = new ConnectionRequest(fields);

    await request.validate();

    const duplicate = matchingRelationships({
      pairKey: request.pairKey,
      status: {
        $in: ["pending", "accepted"],
      },
    })[0];

    if (
      duplicate &&
      ["pending", "accepted"].includes(request.status)
    ) {
      const error = new Error("Duplicate pairKey");

      error.code = 11000;
      error.keyPattern = { pairKey: 1 };

      throw error;
    }

    relationships.set(
      request._id,
      request.toObject()
    );

    return request;
  });

  stub(
    ConnectionRequest,
    "findOneAndUpdate",
    async (filter, update, options) => {
      const existing =
        matchingRelationships(filter)[0];

      if (!existing) return null;

      const updated = {
        ...existing,
        ...update.$set,
      };

      const document = hydrate(updated);

      if (options?.runValidators) {
        await document.validate();
      }

      // Recheck after asynchronous validation.
      const current = relationships.get(existing._id);

      if (!current || !matches(current, filter)) {
        return null;
      }

      relationships.set(
        existing._id,
        document.toObject()
      );

      return options?.returnDocument === "after"
        ? document
        : hydrate(existing);
    }
  );

  function cookieFor(userId) {
    const issuedAt = Math.floor(Date.now() / 1000);
    const sessionId = randomUUID();

    sessions.set(sessionId, {
      _id: sessionId,
      userId,
      createdAt: new Date(issuedAt * 1000),
      expiresAt: new Date(
        (issuedAt + SESSION_LIFETIME_SECONDS) * 1000
      ),
      revokedAt: null,
    });

    const token = signSessionToken(
      {
        userId,
        sessionId,
        issuedAt,
      },
      app.locals.authConfig.jwtSecret
    );

    return `doin_session=${token}`;
  }

  return {
    users,
    sessions,
    relationships,
    cookieFor,

    restore() {
      for (const method of mocks.reverse()) {
        method.mock.restore();
      }
    },
  };
}