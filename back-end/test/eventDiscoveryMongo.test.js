import { expect } from "chai";
import request from "supertest";
import Event from "../src/models/Event.js";
import { mockEventAuthentication } from "./helpers/eventAuth.js";
import { createTestApp } from "./helpers/http.js";

describe("[Elize] MongoDB Event Discovery", function () {
    const app = createTestApp();
    const unauthenticatedApp = createTestApp();
    let auth;

    const originalFind = Event.find;
    const originalFindById = Event.findById;

    const eventId = "event-tennis";

    const event = new Event({
        _id: eventId,
        title: "Tennis Meetup",
        description: "Play tennis with friends.",
        date: "2026-12-10",
        startTime: "15:00",
        endTime: "17:00",
        timezone: "America/New_York",
        location: "Central Park",
        category: "Sports",
        organizerId: "user-alex",
        attendeeIds: [],
        capacity: 20,
        status: "active",
    });

    let capturedFilters;
    let capturedId;

    beforeEach(function () {
        auth = mockEventAuthentication(app);
        capturedFilters = undefined;
        capturedId = undefined;

        Event.find = async function (filters) {
            capturedFilters = filters;
            return [event];
        };

        Event.findById = async function (id) {
            capturedId = id;
            return event;
        };
    });

    afterEach(function () {
        auth.restore();
        Event.find = originalFind;
        Event.findById = originalFindById;
    });

    it("queries only active events", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(capturedFilters).to.deep.equal({
            status: "active",
        });
        expect(res.body).to.have.length(1);
    });

    it("preserves string event and organizer IDs", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(res.body[0].id).to.equal(eventId);
        expect(res.body[0].organizerId).to.equal("user-alex");
    });

    it("searches title, location and category", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({ search: "tennis" });

        expect(res.status).to.equal(200);
        expect(capturedFilters.$or).to.deep.equal([
            {
                title: {
                    $regex: "tennis",
                    $options: "i",
                },
            },
            {
                location: {
                    $regex: "tennis",
                    $options: "i",
                },
            },
            {
                category: {
                    $regex: "tennis",
                    $options: "i",
                },
            },
        ]);
    });

    it("treats special search characters literally", async function () {
        await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({ search: ".*" });

        expect(capturedFilters.$or[0].title.$regex)
            .to.equal("\\.\\*");
    });

    it("normalizes category aliases", async function () {
        await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({ category: "Gaming" });

        expect(capturedFilters.category).to.equal("Games");
    });

    it("combines category, location and date filters", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({
                category: "Sports",
                location: "Central",
                date: "2026-12-10",
            });

        expect(res.status).to.equal(200);
        expect(capturedFilters).to.deep.equal({
            status: "active",
            category: "Sports",
            location: {
                $regex: "Central",
                $options: "i",
            },
            date: "2026-12-10",
        });
    });

    it("returns an empty array for an unsupported category", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({ category: "Unknown" });

        expect(res.status).to.equal(200);
        expect(res.body).to.deep.equal([]);
        expect(capturedFilters).to.equal(undefined);
    });

    it("returns an empty array when no events match", async function () {
        Event.find = async function () {
            return [];
        };

        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(res.body).to.deep.equal([]);
    });

    it("rejects an invalid date filter", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({ date: "2026-02-30" });

        expect(res.status).to.equal(400);
        expect(res.body.error.code)
            .to.equal("VALIDATION_ERROR");
        expect(capturedFilters).to.equal(undefined);
    });

    it("rejects repeated search parameters", async function () {
        const res = await request(app)
            .get("/api/events?search=tennis&search=music")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(400);
        expect(capturedFilters).to.equal(undefined);
    });

    it("combines search with category, location and date filters", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"))
            .query({
                search: "tennis",
                category: "Sports",
                location: "Central",
                date: "2026-12-10",
            });

        expect(res.status).to.equal(200);
        expect(capturedFilters.status).to.equal("active");
        expect(capturedFilters.category).to.equal("Sports");
        expect(capturedFilters.date).to.equal("2026-12-10");
        expect(capturedFilters.location).to.deep.equal({
            $regex: "Central",
            $options: "i",
        });
        expect(capturedFilters.$or[0].title.$regex)
            .to.equal("tennis");
    });

    it("rejects repeated location parameters", async function () {
        const res = await request(app)
            .get("/api/events?location=Central&location=Brooklyn")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(400);
        expect(res.body.error.code)
            .to.equal("VALIDATION_ERROR");
        expect(capturedFilters).to.equal(undefined);
    });

    it("retrieves event details by string ID", async function () {
        const res = await request(app)
            .get(`/api/events/${eventId}`)
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(capturedId).to.equal(eventId);
        expect(res.body.id).to.equal(eventId);
        expect(res.body.title).to.equal("Tennis Meetup");
    });
    it("retrieves event details using a UUID", async function () {
        const uuid = "550e8400-e29b-41d4-a716-446655440000";

        Event.findById = async function (id) {
            capturedId = id;

            return new Event({
                ...event.toObject(),
                _id: uuid,
            });
        };

        const res = await request(app)
            .get(`/api/events/${uuid}`)
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(capturedId).to.equal(uuid);
        expect(res.body.id).to.equal(uuid);
    });
    it("rejects malformed event IDs", async function () {
        const res = await request(app)
            .get("/api/events/invalid-id")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(400);
        expect(capturedId).to.equal(undefined);
    });

    it("returns 404 for a nonexistent event", async function () {
        Event.findById = async function () {
            return null;
        };

        const res = await request(app)
            .get(`/api/events/${eventId}`)
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(404);
        expect(res.body.error.code).to.equal("NOT_FOUND");
    });

    it("preserves the category catalog endpoint", async function () {
        const res = await request(app)
            .get("/api/events/categories")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(res.body).to.include("Sports");
    });

    it("preserves the timezone catalog endpoint", async function () {
        const res = await request(app)
            .get("/api/events/timezones")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(res.body).to.have.property("zones");
    });

    it("rejects unauthenticated event discovery", async function () {
        const res = await request(unauthenticatedApp)
            .get("/api/events");

        expect(res.status).to.equal(401);
        expect(res.body.error.code).to.equal("AUTH_REQUIRED");
        expect(capturedFilters).to.equal(undefined);
    });

    it("rejects unauthenticated event details", async function () {
        const res = await request(unauthenticatedApp)
            .get(`/api/events/${eventId}`);

        expect(res.status).to.equal(401);
        expect(res.body.error.code).to.equal("AUTH_REQUIRED");
        expect(capturedId).to.equal(undefined);
    });

    it("does not trust the legacy Mock-User-Id header", async function () {
        const res = await request(unauthenticatedApp)
            .get("/api/events")
            .set("Mock-User-Id", "user-alex");

        expect(res.status).to.equal(401);
        expect(res.body.error.code).to.equal("AUTH_REQUIRED");
        expect(capturedFilters).to.equal(undefined);
    });

    it("allows unauthenticated access to categories", async function () {
        const res = await request(unauthenticatedApp)
            .get("/api/events/categories");

        expect(res.status).to.equal(200);
        expect(res.body).to.include("Sports");
    });

    it("allows unauthenticated access to timezones", async function () {
        const res = await request(unauthenticatedApp)
            .get("/api/events/timezones");

        expect(res.status).to.equal(200);
        expect(res.body).to.have.property("zones");
    });

    it("prevents caching of protected event responses", async function () {
        const res = await request(app)
            .get("/api/events")
            .set("Cookie", auth.cookie("user-alex"));

        expect(res.status).to.equal(200);
        expect(res.headers["cache-control"]).to.equal("no-store");
    });
});
