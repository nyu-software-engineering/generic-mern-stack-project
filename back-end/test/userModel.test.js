import { rejects } from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { expect } from "chai";
import { seeds } from "../src/data/seeds.js";
import User from "../src/models/User.js";
import { serializePublicUser } from "../src/shared/serializers.js";
import { normalizeInterests } from "../src/shared/validation.js";

describe("[Alpartun] User model", () => {
  it("generates distinct string UUIDs and applies registration defaults", async () => {
    const first = new User({ name: "  Jamie Test  ", email: "  JAMIE@EXAMPLE.TEST  " });
    const second = new User({ name: "Second User", email: "other@example.test" });
    await Promise.all([first.validate(), second.validate()]);

    expect(first.id).to.match(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i);
    expect(second.id).to.not.equal(first.id);
    expect(first.toObject()).to.deep.equal({
      _id: first.id,
      name: "Jamie Test",
      email: "jamie@example.test",
      username: null,
      bio: "",
      location: "",
      imageUrl: "",
      interests: [],
      profileComplete: false,
    });
    expect(second.username).to.equal(null);
  });

  it("validates existing seed users with their readable IDs and no credentials", async () => {
    for (const { id, ...fields } of seeds.users) {
      const user = new User({ _id: id, ...fields });
      await user.validate();
      expect(user.id).to.equal(id);
      expect(user.credentials).to.equal(undefined);
    }
  });

  it("validates canonical interests and rejects values outside the catalog", async () => {
    const interests = normalizeInterests([" Arts ", "Gaming", ...seeds.interests]);
    expect(interests).to.deep.equal([
      "Art", "Games", ...seeds.interests.filter((name) => name !== "Art" && name !== "Games"),
    ]);
    const user = new User({ name: "Jamie Test", email: "jamie@example.test", interests });
    await user.validate();

    expect(normalizeInterests(["Swimming"])).to.equal(null);
    user.interests = ["Swimming"];
    await rejects(user.validate(), { name: "ValidationError", message: /interests\.0/ });
  });

  it("declares the email, partial case-insensitive username, and interest indexes", () => {
    expect(User.schema.indexes()).to.deep.equal([
      [{ email: 1 }, { unique: true }],
      [{ username: 1 }, {
        unique: true,
        partialFilterExpression: { username: { $type: "string" } },
        collation: { locale: "en", strength: 2 },
      }],
      [{ interests: 1 }, {}],
    ]);
  });

  it("preserves the public shape for plain records, documents, and lean results", () => {
    const { id, email, ...profile } = seeds.users[0];
    const privateFields = { email, credentials: { salt: "fixture-salt", hash: "fixture-hash" }, __v: 1 };
    const record = { _id: id, ...profile, ...privateFields };
    const document = User.hydrate(record);

    expect(serializePublicUser({ id, ...profile, ...privateFields })).to.deep.equal({ id, ...profile });
    expect(serializePublicUser(document)).to.deep.equal({ id, ...profile });
    expect(serializePublicUser(record)).to.deep.equal({ id, ...profile });
    expect(document.toJSON()).to.deep.equal({ id, ...profile });
  });

  it("creates, reads, and updates a user through Mongoose with private fields opt-in", async () => {
    const password = "Example123! ";
    const salt = "a".repeat(32);
    const credentials = { salt, hash: scryptSync(password, salt, 64).toString("hex") };
    const collection = User.collection;
    const { insertOne, findOne, updateOne } = collection;
    let stored;

    // Stub only the MongoDB boundary so Mongoose still validates, projects, and saves.
    collection.insertOne = async (record) => {
      stored = record;
      return { insertedId: record._id };
    };
    collection.findOne = async (filter, { projection } = {}) => {
      if (filter._id !== stored._id && filter.email !== stored.email) return null;
      return Object.fromEntries(Object.entries(stored).filter(([key]) => projection?.[key] !== 0));
    };
    collection.updateOne = async (filter, { $set }) => {
      expect(filter._id).to.equal(stored._id);
      Object.assign(stored, $set);
      return { matchedCount: 1 };
    };

    try {
      const created = await User.create({ name: "Jamie Test", email: "jamie@example.test", credentials });
      const profile = await User.findById(created.id);
      const leanProfile = await User.findById(created.id).lean();
      expect(profile.email).to.equal(undefined);
      expect(profile.credentials).to.equal(undefined);
      expect(leanProfile).to.not.have.property("email");
      expect(leanProfile).to.not.have.property("credentials");

      profile.bio = "An updated bio.";
      await profile.save();
      const account = await User.findOne({ email: " JAMIE@EXAMPLE.TEST " }).select("+email +credentials");
      expect(account.bio).to.equal("An updated bio.");
      expect(account.email).to.equal("jamie@example.test");
      expect(account.credentials.toObject()).to.deep.equal(credentials);
      expect(account.toJSON()).to.not.have.property("credentials");
    } finally {
      Object.assign(collection, { insertOne, findOne, updateOne });
    }
  });
});
