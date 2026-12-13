
import { expect } from "chai";
import request from "supertest";
import Event from "../../src/models/Event.js";
import Session from "../../src/models/Session.js";
import { authenticateRequest, createTestSession } from "../helpers/auth.js";
import {
  clearTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
} from "../helpers/database.js";
import { createAuthenticatedTestUser, getEventFixtures } from "../helpers/fixtures.js";
import { createIntegrationApp } from "../helpers/integrationApp.js";

describe("[Elize] Events API #108", function () {
  this.timeout(30000);

  let app;
  let session;

  function get(path) {
    return authenticateRequest(request(app).get(path), session);
  }

  before(async () => {
    await connectTestDatabase();
    app = createIntegrationApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    await Event.insertMany(getEventFixtures());

    const user = await createAuthenticatedTestUser();
    session = await createTestSession(Session, user.id);
  });

  after(async () => {
    await disconnectTestDatabase();
  });

  it("returns all active events with the expected IDs", async () => {
    const response = await get("/api/events");

    expect(response.status).to.equal(200);
    expect(response.body).to.be.an("array");
    expect(response.body).to.have.lengthOf(2);

    const ids = response.body.map((event) => event.id);

    expect(ids).to.have.members(["event-1", "event-2"]);
    expect(response.body.every(
      (event) => event.status === "active"
    )).to.equal(true);
  });

  it("excludes cancelled events from active listings", async () => {
    await Event.updateOne(
      { _id: "event-1" },
      { $set: { status: "cancelled" } }
    );

    const response = await get("/api/events");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-2");
    expect(response.body.some(
      (item) => item.id === "event-1"
    )).to.equal(false);
  });

  it("returns one event by ID", async () => {
    const response = await get("/api/events/event-1");

    expect(response.status).to.equal(200);
    expect(response.body.id).to.equal("event-1");
    expect(response.body.title).to.equal("Tennis Meetup");
  });

  it("returns the available event categories", async () => {
    const response = await request(app)
      .get("/api/events/categories");

    expect(response.status).to.equal(200);
    expect(response.body).to.include("Sports");
    expect(response.body).to.include("Games");
  });

  it("filters events by category", async () => {
    const response = await get("/api/events?category=Sports");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-1");
    expect(response.body[0].category).to.equal("Sports");
  });

  it("normalizes category aliases", async () => {
    const response = await get("/api/events?category=Gaming");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-2");
    expect(response.body[0].category).to.equal("Games");
  });

  it("searches events by title and excludes unrelated events", async () => {
    const response = await get("/api/events?search=Tennis");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].title).to.equal("Tennis Meetup");

    expect(response.body.some(
      (event) => event.id === "event-2"
    )).to.equal(false);
  });

  it("searches events without case sensitivity", async () => {
    const response = await get("/api/events?search=tEnNiS");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-1");
  });

  it("searches locations and categories without case sensitivity", async () => {
    for (const search of ["cEnTrAl PaRk", "sPoRtS"]) {
      const response = await get("/api/events")
        .query({ search });

      expect(response.status).to.equal(200);
      expect(response.body.map((event) => event.id))
        .to.deep.equal(["event-1"]);
    }
  });

  it("trims surrounding whitespace from search terms", async () => {
    const response = await get("/api/events")
      .query({ search: "  Tennis  " });

    expect(response.status).to.equal(200);
    expect(response.body.map((event) => event.id))
      .to.deep.equal(["event-1"]);
  });

  it("ignores whitespace-only search terms", async () => {
    const response = await get("/api/events")
      .query({ search: "   " });

    expect(response.status).to.equal(200);
    expect(response.body.map((event) => event.id))
      .to.have.members(["event-1", "event-2"]);
  });

  it("matches special search characters as literal text", async () => {
    await Event.updateOne(
      { _id: "event-1" },
      { $set: { title: "Tennis (Beginner)" } }
    );

    const response = await get("/api/events")
      .query({ search: "(Beginner)" });

    expect(response.status).to.equal(200);
    expect(response.body.map((event) => event.id))
      .to.deep.equal(["event-1"]);

    const wildcardResponse = await get("/api/events")
      .query({ search: ".*" });

    expect(wildcardResponse.status).to.equal(200);
    expect(wildcardResponse.body).to.deep.equal([]);
  });

  it("excludes cancelled events from keyword searches", async () => {
    await Event.updateOne(
      { _id: "event-1" },
      { $set: { status: "cancelled" } }
    );

    const response = await get("/api/events")
      .query({ search: "Tennis" });

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal([]);
  });

  it("returns an empty array when no events match", async () => {
    const response = await get("/api/events?search=NonexistentActivity");

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal([]);
  });

  it("filters events by location", async () => {
    const response = await get("/api/events?location=Brooklyn");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-2");
    expect(response.body[0].location).to.equal("Brooklyn");
  });

  it("filters locations without case sensitivity", async () => {
    const response = await get("/api/events?location=central%20park");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-1");
  });

  it("filters events by date", async () => {
    const response = await get("/api/events?date=2026-11-25");

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-1");
    expect(response.body[0].date).to.equal("2026-11-25");
  });

  it("combines search, category, location, and date filters", async () => {
    const response = await get("/api/events")
      .query({
        search: "tennis",
        category: "Sports",
        location: "Central Park",
        date: "2026-11-25",
      });

    expect(response.status).to.equal(200);
    expect(response.body).to.have.lengthOf(1);
    expect(response.body[0].id).to.equal("event-1");
  });

  it("returns no results when combined filters do not match", async () => {
    const response = await get("/api/events")
      .query({
        search: "Tennis",
        category: "Games",
      });

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal([]);
  });


  it("normalizes category case and surrounding whitespace", async () => {
    const response = await get("/api/events")
      .query({ category: "  sPoRtS  " });

    expect(response.status).to.equal(200);
    expect(response.body.map((event) => event.id))
      .to.deep.equal(["event-1"]);
  });

  it("trims surrounding whitespace from date filters", async () => {
    const response = await get("/api/events")
      .query({ date: "  2026-11-25  " });

    expect(response.status).to.equal(200);
    expect(response.body.map((event) => event.id))
      .to.deep.equal(["event-1"]);
  });

  it("ignores whitespace-only category and date filters", async () => {
    const response = await get("/api/events")
      .query({ category: "   ", date: "   " });

    expect(response.status).to.equal(200);
    expect(response.body.map((event) => event.id))
      .to.have.members(["event-1", "event-2"]);
  });

  it("returns no events for unsupported categories", async () => {
    const response = await get("/api/events")
      .query({ category: "UnsupportedCategory" });

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal([]);
  });

  it("combines category and date filters independently of search", async () => {
    const matchingResponse = await get("/api/events")
      .query({ category: "Sports", date: "2026-11-25" });

    expect(matchingResponse.status).to.equal(200);
    expect(matchingResponse.body.map((event) => event.id))
      .to.deep.equal(["event-1"]);

    const mismatchingResponse = await get("/api/events")
      .query({ category: "Games", date: "2026-11-25" });

    expect(mismatchingResponse.status).to.equal(200);
    expect(mismatchingResponse.body).to.deep.equal([]);
  });

  it("filters by the event-local date across time zones", async () => {
    await Event.updateOne(
      { _id: "event-1" },
      {
        $set: {
          date: "2026-11-25",
          startTime: "23:00",
          endTime: "23:59",
          timezone: "America/Los_Angeles",
        },
      }
    );

    const localDateResponse = await get("/api/events")
      .query({ category: "Sports", date: "2026-11-25" });

    expect(localDateResponse.status).to.equal(200);
    expect(localDateResponse.body.map((event) => event.id))
      .to.deep.equal(["event-1"]);

    const nextDateResponse = await get("/api/events")
      .query({ category: "Sports", date: "2026-11-26" });

    expect(nextDateResponse.status).to.equal(200);
    expect(nextDateResponse.body).to.deep.equal([]);
  });

  it("rejects repeated date parameters", async () => {
    const response = await get(
      "/api/events?date=2026-11-25&date=2026-11-26"
    );

    expect(response.status).to.equal(400);
    expect(response.body.error.code)
      .to.equal("VALIDATION_ERROR");
  });

  it("restores all active events after clearing search and filters", async () => {
    const filtered = await get("/api/events")
      .query({
        search: "tennis",
        category: "Sports",
        location: "Central Park",
        date: "2026-11-25",
      });

    expect(filtered.status).to.equal(200);
    expect(filtered.body).to.have.lengthOf(1);
    expect(filtered.body[0].id).to.equal("event-1");

    const cleared = await get("/api/events");

    expect(cleared.status).to.equal(200);
    expect(cleared.body).to.have.lengthOf(2);
    expect(cleared.body.map((event) => event.id))
      .to.have.members(["event-1", "event-2"]);
  });

  it("returns no results when search and location conflict", async () => {
    const response = await get("/api/events")
      .query({
        search: "Tennis",
        location: "Brooklyn",
      });

    expect(response.status).to.equal(200);
    expect(response.body).to.deep.equal([]);
  });

  it("rejects repeated location filters", async () => {
    const response = await get(
      "/api/events?location=Central&location=Brooklyn"
    );

    expect(response.status).to.equal(400);
    expect(response.body.error.code)
      .to.equal("VALIDATION_ERROR");
  });


  it("rejects impossible dates", async () => {
    const response = await get("/api/events?date=2026-02-30");

    expect(response.status).to.equal(400);
    expect(response.body.error.code).to.equal(
      "VALIDATION_ERROR"
    );
  });

  it("rejects invalid date formats", async () => {
    const response = await get("/api/events?date=not-a-date");

    expect(response.status).to.equal(400);
    expect(response.body.error.code).to.equal(
      "VALIDATION_ERROR"
    );
  });

  it("rejects repeated query parameters", async () => {
    const response = await get("/api/events?category=Sports&category=Games");

    expect(response.status).to.equal(400);
    expect(response.body.error.code).to.equal(
      "VALIDATION_ERROR"
    );
  });

  it("returns 404 for an unknown event", async () => {
    const response = await get("/api/events/event-unknown");

    expect(response.status).to.equal(404);
    expect(response.body.error.code).to.equal("NOT_FOUND");
  });
});
