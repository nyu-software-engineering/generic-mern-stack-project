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
import {
  createAuthenticatedTestUser,
  getEventFixtures,
} from "../helpers/fixtures.js";
import { createIntegrationApp } from "../helpers/integrationApp.js";

describe("[Elize] Event Editing and Cancellation API #106", function () {
  this.timeout(30000);

  let app;
  let organizer;
  let otherUser;
  let organizerSession;
  let otherSession;

  before(async () => {
    await connectTestDatabase();
    app = createIntegrationApp();
  });

  beforeEach(async () => {
    await clearTestDatabase();

    organizer = await createAuthenticatedTestUser();
    otherUser = await createAuthenticatedTestUser();

    organizerSession = await createTestSession(Session, organizer.id);
    otherSession = await createTestSession(Session, otherUser.id);

    await Event.insertMany(
      getEventFixtures().map((event) => ({
        ...event,
        organizerId: organizer.id,
      }))
    );
  });

  after(async () => {
    await disconnectTestDatabase();
  });

  const editEvent = (eventId, changes, userId = "user-alex") =>
    authenticateRequest(
      request(app).patch(`/api/events/${eventId}`),
      userId === "user-alex" ? organizerSession : otherSession
    ).send(changes);

  const cancelEvent = (eventId, userId = "user-alex") =>
    authenticateRequest(
      request(app).delete(`/api/events/${eventId}`),
      userId === "user-alex" ? organizerSession : otherSession
    );

  it("allows the organizer to edit event information", async () => {
    const response = await editEvent("event-1", {
      title: "Updated Tennis Meetup",
      location: "Brooklyn",
    });

    expect(response.status).to.equal(200);
    expect(response.body.title).to.equal("Updated Tennis Meetup");
    expect(response.body.location).to.equal("Brooklyn");
  });

  it("updates the event in MongoDB", async () => {
    const response = await editEvent("event-1", {
      description: "New description",
    });

    expect(response.status).to.equal(200);
    const savedEvent = await Event.findById("event-1");
    expect(savedEvent.description).to.equal("New description");
  });

  it("shows edited information through GET", async () => {
    await editEvent("event-1", {
      title: "Friday Tennis",
    });

    const response = await authenticateRequest(
      request(app).get("/api/events/event-1"),
      organizerSession
    );

    expect(response.status).to.equal(200);
    expect(response.body.title).to.equal("Friday Tennis");
  });

  it("rejects editing by a different user", async () => {
    const response = await editEvent(
      "event-1",
      { title: "Unauthorized" },
      "user-jordan"
    );

    expect(response.status).to.equal(403);
    expect(response.body.error.code).to.equal("FORBIDDEN");
  });

  it("requires authentication for editing", async () => {
    const response = await request(app)
      .patch("/api/events/event-1")
      .set("Origin", process.env.APP_ALLOWED_ORIGINS.split(",")[0].trim())
      .send({ title: "Unauthorized" });

    expect(response.status).to.equal(401);
  });

  it("returns 404 for nonexistent events", async () => {
    const response = await editEvent("event-missing", {
      title: "Not Found",
    });

    expect(response.status).to.equal(404);
  });

  it("rejects impossible dates without changing the event", async () => {
    const originalDate = (await Event.findById("event-1")).date;

    const response = await editEvent("event-1", {
      date: "2026-02-30",
    });

    expect(response.status).to.equal(400);
    expect((await Event.findById("event-1")).date).to.equal(originalDate);
  });

  it("rejects invalid time ranges", async () => {
    const response = await editEvent("event-1", {
      startTime: "20:00",
      endTime: "15:00",
    });

    expect(response.status).to.equal(400);
  });

  it("rejects invalid categories", async () => {
    const response = await editEvent("event-1", {
      category: "NotACategory",
    });

    expect(response.status).to.equal(400);
  });

  it("normalizes category aliases", async () => {
    const response = await editEvent("event-1", {
      category: "Gaming",
    });

    expect(response.status).to.equal(200);
    expect(response.body.category).to.equal("Games");
  });

  it("prevents changing organizer or status through PATCH", async () => {
    const response = await editEvent("event-1", {
      organizerId: "user-jordan",
      status: "active",
    });

    expect(response.status).to.equal(400);
    expect((await Event.findById("event-1")).organizerId).to.equal(organizer.id);
  });

  it("rejects empty updates", async () => {
    const response = await editEvent("event-1", {});

    expect(response.status).to.equal(400);
  });

  it("allows the organizer to cancel an event", async () => {
    const response = await cancelEvent("event-1");

    expect(response.status).to.equal(200);
    expect(response.body.status).to.equal("cancelled");
    expect((await Event.findById("event-1")).status).to.equal("cancelled");
  });

  it("removes cancelled events from active GET listings", async () => {
    await cancelEvent("event-1");

    const response = await authenticateRequest(
      request(app).get("/api/events"),
      organizerSession
    );

    expect(response.status).to.equal(200);
    expect(response.body.some(
      (event) => event.id === "event-1"
    )).to.equal(false);
  });

  it("prevents a different user from cancelling", async () => {
    const response = await cancelEvent("event-1", "user-jordan");

    expect(response.status).to.equal(403);
    expect((await Event.findById("event-1")).status).to.equal("active");
  });

  it("requires authentication for cancellation", async () => {
    const response = await request(app)
      .delete("/api/events/event-1")
      .set("Origin", process.env.APP_ALLOWED_ORIGINS.split(",")[0].trim());

    expect(response.status).to.equal(401);
  });

  it("returns 404 when cancelling a nonexistent event", async () => {
    const response = await cancelEvent("event-missing");

    expect(response.status).to.equal(404);
  });

  it("prevents editing a cancelled event", async () => {
    await cancelEvent("event-1");

    const response = await editEvent("event-1", {
      title: "Should Not Update",
    });

    expect(response.status).to.equal(409);
  });

  it("prevents cancelling the same event twice", async () => {
    await cancelEvent("event-1");

    const response = await cancelEvent("event-1");

    expect(response.status).to.equal(409);
  });
  it("preserves attendees when editing event information", async () => {
    await Event.updateOne(
      { _id: "event-1" },
      { $set: { attendeeIds: [otherUser.id] } }
    );

    const response = await editEvent("event-1", {
      title: "Updated Event",
    });

    expect(response.status).to.equal(200);

    const savedEvent = await Event.findById("event-1");
    expect(savedEvent.attendeeIds).to.deep.equal([otherUser.id]);
  });

  it("rejects capacity below existing attendance", async () => {
    const thirdUser = await createAuthenticatedTestUser();

    await Event.updateOne(
      { _id: "event-1" },
      { $set: { attendeeIds: [otherUser.id, thirdUser.id] } }
    );
    const original = await Event.findById("event-1").lean();

    const response = await editEvent("event-1", {
      capacity: 1,
    });

    expect(response.status).to.equal(409);
    expect(response.body.error.code).to.equal("CAPACITY_BELOW_GUEST_COUNT");

    const savedEvent = await Event.findById("event-1").lean();
    expect(savedEvent).to.deep.equal(original);
  });

  it("preserves edited information across database reconnections", async () => {
    const response = await editEvent("event-1", {
      title: "Persistent Event",
    });

    expect(response.status).to.equal(200);

    await disconnectTestDatabase();
    await connectTestDatabase();

    const savedEvent = await Event.findById("event-1");
    expect(savedEvent.title).to.equal("Persistent Event");
  });

    it("verifies the complete event lifecycle", async () => {
    const created = await authenticateRequest(
      request(app).post("/api/events"),
      organizerSession
    ).send({
      title: "Lifecycle Test Event",
      description: "Testing the complete event lifecycle",
      date: "2030-06-10",
      startTime: "15:00",
      endTime: "17:00",
      timezone: "America/New_York",
      location: "New York",
      category: "Sports",
      capacity: 1,
    });

    expect(created.status).to.equal(201);

    const eventId = created.body.id;

    const joined = await authenticateRequest(
      request(app).post(`/api/events/${eventId}/rsvp`),
      otherSession
    );

    expect(joined.status).to.equal(200);

    const edited = await editEvent(eventId, {
      title: "Updated Lifecycle Event",
    });

    expect(edited.status).to.equal(200);
    expect(edited.body.attendeeIds).to.include(otherUser.id);

    const original = await Event.findById(eventId).lean();

    const unauthorizedEdit = await editEvent(
      eventId,
      { title: "Unauthorized" },
      "user-jordan"
    );

    expect(unauthorizedEdit.status).to.equal(403);

    const unauthorizedCancel = await cancelEvent(
      eventId,
      "user-jordan"
    );

    expect(unauthorizedCancel.status).to.equal(403);

    const unchanged = await Event.findById(eventId).lean();
    expect(unchanged).to.deep.equal(original);

    const left = await authenticateRequest(
      request(app).delete(`/api/events/${eventId}/rsvp`),
      otherSession
    );

    expect(left.status).to.equal(200);
    expect(left.body.attendeeIds).to.be.empty;

    const cancelled = await cancelEvent(eventId);

    expect(cancelled.status).to.equal(200);
    expect(cancelled.body.status).to.equal("cancelled");

    const saved = await Event.findById(eventId);
    expect(saved.status).to.equal("cancelled");
    expect(saved.title).to.equal("Updated Lifecycle Event");
  });
});
