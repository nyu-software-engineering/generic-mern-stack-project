import { mock } from "node:test";
import Session from "../../src/models/Session.js";
import User from "../../src/models/User.js";

export function mockOnboardingDatabase() {
  const users = new Map();
  const sessions = new Map();

  function project(user, projection) {
    if (!user) return null;
    return structuredClone(Object.fromEntries(Object.entries(user).filter(([key]) => projection?.[key] !== 0)));
  }

  const insertUser = mock.method(User.collection, "insertOne", async (record) => {
    users.set(record._id, structuredClone(record));
    return { insertedId: record._id };
  });
  const findUser = mock.method(User.collection, "findOne", async (filter, { projection, collation } = {}) => {
    const user = filter._id !== undefined ? users.get(filter._id) : [...users.values()].find((record) => {
      if (filter.username === undefined) return record.email === filter.email;
      return collation?.strength === 2
        ? record.username?.toLowerCase() === filter.username.toLowerCase()
        : record.username === filter.username;
    });
    return project(user, projection);
  });

  function saveUser({ _id }, { $set }) {
    const user = users.get(_id);
    if (!user) return null;
    const saved = { ...user, ...$set };
    if ($set.interests) saved.interests = [...$set.interests];
    users.set(_id, saved);
    return saved;
  }

  const updateUser = mock.method(User.collection, "updateOne", async (filter, update) => {
    const saved = saveUser(filter, update);
    return { matchedCount: Number(saved !== null) };
  });
  const findAndUpdateUser = mock.method(User.collection, "findOneAndUpdate", async (filter, update, options = {}) => {
    const previous = users.get(filter._id);
    const saved = saveUser(filter, update);
    return project(options.returnDocument === "after" ? saved : previous, options.projection);
  });
  const insertSession = mock.method(Session.collection, "insertOne", async (record) => {
    sessions.set(record._id, structuredClone(record));
    return { insertedId: record._id };
  });
  const findSession = mock.method(Session.collection, "findOne", async ({ _id, userId }) => {
    const record = sessions.get(_id);
    return record?.userId === userId ? structuredClone(record) : null;
  });

  return {
    users,
    updateUser,
    findAndUpdateUser,
    restore() {
      for (const method of [insertUser, findUser, updateUser, findAndUpdateUser, insertSession, findSession]) {
        method.mock.restore();
      }
    },
  };
}
