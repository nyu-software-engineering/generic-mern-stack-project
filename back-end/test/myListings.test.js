import { expect, use } from "chai";
import chaiHttp, { request } from "chai-http";
import app from "../app.js";
import { bearer } from "./helpers/auth.js";

use(chaiHttp);

const api = () => request.execute(app);
const as = (req, id = "user1") => req.set("Authorization", bearer(id));

const newListing = {
    title: "Test Loft",
    location: "1 Pine St, Seattle, WA",
    price: 1800,
    startDate: "2027-06-01",
    endDate: "2027-08-15",
    photos: ["/uploads/first.jpg"],
};

describe("Listings API", () => {
    it("should return all listings as an array", async () => {
        const res = await api().get("/api/listings");

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array");
    });

    it("should return the details of one listing", async () => {
        const res = await api().get("/api/listings/000000000000000000000001");

        expect(res).to.have.status(200);
        expect(res.body.id).to.equal("000000000000000000000001");
        expect(res.body.photos).to.be.an("array");
    });

    it("should return 404 for a listing that does not exist", async () => {
        const res = await api().get("/api/listings/000000000000000000000999");

        expect(res).to.have.status(404);
        expect(res.body.error).to.equal("Listing not found.");
    });

    it("should create a listing", async () => {
        const res = await as(api().post("/api/listings")).send(newListing);

        expect(res).to.have.status(201);
        expect(res.body.price).to.equal("$1,800");
        expect(res.body.availability).to.equal("Jun 1 – Aug 15");
    });

    it("should reject a listing with missing fields", async () => {
        const res = await as(api().post("/api/listings"))
            .send({ title: "Only a title" });

        expect(res).to.have.status(400);
    });

    it("should reject a listing with no photos", async () => {
        const res = await as(api().post("/api/listings"))
            .send({ ...newListing, photos: [] });

        expect(res).to.have.status(400);
    });

    it("should update a listing", async () => {
        const created = await as(api().post("/api/listings")).send(newListing);

        expect(created).to.have.status(201);

        const res = await as(api().put(`/api/listings/${created.body.id}`))
            .send({ title: "New Title" });

        expect(res).to.have.status(200);
        expect(res.body.title).to.equal("New Title");
    });
});

describe("My Listings API", () => {
    it("should return active and past listings", async () => {
        const res = await as(api().get("/api/users/me/listings"));

        expect(res).to.have.status(200);
        expect(res.body.active).to.be.an("array");
        expect(res.body.past).to.be.an("array");
    });

    it("should move a listing to past when it is taken down", async () => {
        const created = await as(api().post("/api/listings")).send(newListing);

        expect(created).to.have.status(201);

        const updated = await as(api().put(`/api/listings/${created.body.id}`))
            .send({ active: false });

        expect(updated).to.have.status(200);

        const res = await as(api().get("/api/users/me/listings"));

        expect(res).to.have.status(200);
        expect(res.body.past.some(
            listing => listing.id === created.body.id
        )).to.equal(true);

        expect(res.body.active.some(
            listing => listing.id === created.body.id
        )).to.equal(false);
    });

    it("should delete a listing", async () => {
        const created = await as(api().post("/api/listings")).send(newListing);

        expect(created).to.have.status(201);

        const res = await as(
            api().delete(`/api/users/me/listings/${created.body.id}`)
        );

        expect(res).to.have.status(204);

        const deleted = await api().get(`/api/listings/${created.body.id}`);

        expect(deleted).to.have.status(404);
    });

    it("should not delete someone else's listing", async () => {
        const created = await as(api().post("/api/listings"), "user2")
            .send(newListing);

        expect(created).to.have.status(201);

        const res = await as(
            api().delete(`/api/users/me/listings/${created.body.id}`),
            "user1"
        );

        expect(res).to.have.status(403);

        const existing = await api().get(`/api/listings/${created.body.id}`);

        expect(existing).to.have.status(200);
    });
});

describe("Other API routes", () => {
    it("should return the user's payment methods as an array", async () => {
        const res = await as(api().get("/api/users/me/payment-methods"));

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array");
    });

    it("should reject an image upload with no files", async () => {
        const res = await as(api().post("/api/uploads/listing-images"));

        expect(res).to.have.status(400);
    });
});