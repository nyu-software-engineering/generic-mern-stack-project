import { expect } from "chai";
import request from "supertest";
import { createApp } from "../src/app.js";
import { resetStore } from "../src/data/store.js";
import User from "../src/models/User.js";

// Profile retrieval and updates against MongoDB (#171). The User model
// entry points are stubbed with in-memory documents, the same pattern
// the other MongoDB tests use, so the suite needs no running database.
// Identity still resolves through the mock identity middleware and the
// seeded store, exactly as it does for the running server.
describe("[Alp] MongoDB profile retrieval and updates", function () {
  const app = createApp();

  const originalFindById = User.findById;
  const originalFindOne = User.findOne;
  const originalSave = User.prototype.save;

  let documents;
  let usernameHolder;

  function makeUser(overrides = {}) {
    return new User({
      _id: "user-alex",
      name: "Alex Morgan",
      email: "alex@example.com",
      username: "alexmorgan",
      bio: "I love exploring coffee shops and going on weekend hikes.",
      location: "New York, NY",
      imageUrl: "https://picsum.photos/seed/doin-alex/200/200",
      interests: ["Coffee", "Hiking"],
      profileComplete: true,
      ...overrides,
    });
  }

  beforeEach(function () {
    resetStore();
    documents = new Map();
    usernameHolder = null;

    User.findById = async (id) => documents.get(id) ?? null;
    User.findOne = () => ({
      collation: () => Promise.resolve(usernameHolder),
    });
    User.prototype.save = async function () {
      return this;
    };
  });

  afterEach(function () {
    User.findById = originalFindById;
    User.findOne = originalFindOne;
    User.prototype.save = originalSave;
  });

  it("returns the public profile shape for a stored user", async function () {
    documents.set("user-alex", makeUser());

    const res = await request(app).get("/api/users/user-alex");

    expect(res.status).to.equal(200);
    expect(res.body.id).to.equal("user-alex");
    expect(res.body.username).to.equal("alexmorgan");
    expect(res.body).to.not.have.property("email");
    expect(res.body).to.not.have.property("credentials");
    expect(res.body.stats).to.be.an("object");
    expect(res.body.stats).to.have.all.keys("connections", "hosted", "attended");
  });

  it("returns no statistics while a profile is incomplete", async function () {
    documents.set("user-new", makeUser({ _id: "user-new", username: null, profileComplete: false }));

    const res = await request(app).get("/api/users/user-new");

    expect(res.status).to.equal(200);
    expect(res.body).to.not.have.property("stats");
  });

  it("returns the shared 404 when the user does not exist", async function () {
    const res = await request(app).get("/api/users/user-missing");

    expect(res.status).to.equal(404);
    expect(res.body.error.code).to.equal("NOT_FOUND");
  });

  it("updates the profile of the acting user", async function () {
    documents.set("user-alex", makeUser());

    const res = await request(app)
      .patch("/api/users/user-alex")
      .set("Mock-User-Id", "user-alex")
      .send({ bio: "A new bio." });

    expect(res.status).to.equal(200);
    expect(res.body.bio).to.equal("A new bio.");
  });

  it("refuses to update someone else's profile", async function () {
    documents.set("user-alex", makeUser());

    const res = await request(app)
      .patch("/api/users/user-alex")
      .set("Mock-User-Id", "user-jordan")
      .send({ bio: "A new bio." });

    expect(res.status).to.equal(403);
    expect(res.body.error.code).to.equal("FORBIDDEN");
  });

  it("rejects a username another user already holds", async function () {
    documents.set("user-alex", makeUser());
    usernameHolder = makeUser({ _id: "user-jordan", username: "jordanlee" });

    const res = await request(app)
      .patch("/api/users/user-alex")
      .set("Mock-User-Id", "user-alex")
      .send({ username: "JordanLee" });

    expect(res.status).to.equal(409);
    expect(res.body.error.code).to.equal("DUPLICATE_USERNAME");
  });

  it("completes profile setup and marks the profile complete", async function () {
    const sam = makeUser({
      _id: "user-sam",
      name: "Sam Rivera",
      email: "sam@example.com",
      username: null,
      profileComplete: false,
    });
    documents.set("user-sam", sam);
    usernameHolder = sam;

    const res = await request(app)
      .post("/api/profiles")
      .set("Mock-User-Id", "user-sam")
      .send({ username: "samrivera", bio: "Into sports and museums." });

    expect(res.status).to.equal(200);
    expect(res.body.username).to.equal("samrivera");
    expect(res.body.profileComplete).to.equal(true);
  });

  it("leaves email and credentials out of the serialized user", function () {
    const user = makeUser({
      credentials: { salt: "salt-value", hash: "hash-value" },
    });

    const json = user.toJSON();

    expect(json).to.not.have.property("email");
    expect(json).to.not.have.property("credentials");
    expect(json.id).to.equal("user-alex");
  });
});
