import { expect, use } from "chai";
import chaiHttp, { request } from "chai-http";
import app from "../app.js";
import SavedList from "../models/SavedList.js";
import { bearer } from "./helpers/auth.js";

use(chaiHttp);

const api = () => request.execute(app);
const listingId = "000000000000000000000001";
const nonexistentId = "ffffffffffffffffffffffff";

describe("Saved Listings API", () => {

    it("should return saved listings as an empty array initially", async () => {
        const res = await api()
            .get("/api/saved")
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array").that.is.empty;
    });

    it("should save a listing", async () => {
        const res = await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(200);
        expect(res.body).to.include(listingId);

        const saved = await api()
            .get("/api/saved")
            .set("Authorization", bearer("user1"));

        expect(saved).to.have.status(200);
        expect(saved.body.some(
            listing => listing.id === listingId
        )).to.equal(true);
    });

    it("should persist saved listings in MongoDB", async () => {
        await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        const saved = await SavedList.findById("user1");

        expect(saved).to.not.equal(null);
        expect(saved.listingIds.map(String)).to.include(listingId);
    });

    it("should remove a saved listing", async () => {
        await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        const res = await api()
            .delete(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(200);

        const saved = await api()
            .get("/api/saved")
            .set("Authorization", bearer("user1"));

        expect(saved).to.have.status(200);
        expect(saved.body).to.be.an("array").that.is.empty;
    });

    it("should prevent duplicate saves", async () => {
        await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        const saved = await SavedList.findById("user1");

        expect(saved.listingIds.map(String)).to.deep.equal([listingId]);
    });

    it("should reject a nonexistent listing", async () => {
        const res = await api()
            .post(`/api/saved/${nonexistentId}`)
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(404);
        expect(res.body.error).to.equal("Listing not found");
    });

    it("should reject an invalid listing ID", async () => {
        const res = await api()
            .post("/api/saved/123")
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(400);
    });

    it("should isolate saved listings between users", async () => {
        await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"));

        const res = await api()
            .get("/api/saved")
            .set("Authorization", bearer("user2"));

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array").that.is.empty;
    });

    it("should reject unauthenticated requests", async () => {
        const get = await api().get("/api/saved");
        const post = await api().post(`/api/saved/${listingId}`);
        const remove = await api().delete(`/api/saved/${listingId}`);

        expect(get).to.have.status(401);
        expect(post).to.have.status(401);
        expect(remove).to.have.status(401);
    });

    it("should ignore an identity supplied through x-user-id", async () => {
        const res = await api()
            .post(`/api/saved/${listingId}`)
            .set("Authorization", bearer("user1"))
            .set("x-user-id", "user2");

        expect(res).to.have.status(200);

        const saved1 = await SavedList.findById("user1");
        const saved2 = await SavedList.findById("user2");

        expect(saved1.listingIds.map(String)).to.include(listingId);
        expect(saved2).to.equal(null);
    });

});