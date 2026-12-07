import { expect, use } from "chai";
import chaiHttp, { request } from "chai-http";
import app from "../app.js";
import Review from "../models/Review.js";
import { bearer } from "./helpers/auth.js";

use(chaiHttp);

const api = () => request.execute(app);
const nonexistentId = "ffffffffffffffffffffffff";

const reviewData = {
    targetUserId: "user1",
    rating: 5,
    text: "Great communication and rental experience.",
};

async function createReview(authorId = "user2", data = reviewData) {
    return api()
        .post("/api/reviews")
        .set("Authorization", bearer(authorId))
        .send(data);
}


describe("Create Reviews API", () => {

    it("should create a review", async () => {
        const res = await createReview();

        expect(res).to.have.status(201);
        expect(res.body.targetUserId).to.equal("user1");
        expect(res.body.authorUserId).to.equal("user2");
        expect(res.body.rating).to.equal(5);
        expect(res.body.text).to.equal(reviewData.text);
        expect(res.body.likes).to.equal(0);
        expect(res.body.likedBy).to.deep.equal([]);
    });

    it("should persist a review in MongoDB", async () => {
        const res = await createReview();

        expect(res).to.have.status(201);

        const saved = await Review.findById(res.body.id);

        expect(saved).to.not.equal(null);
        expect(saved.authorUserId).to.equal("user2");
        expect(saved.targetUserId).to.equal("user1");
        expect(saved.text).to.equal(reviewData.text);
    });

    it("should reject invalid ratings", async () => {
        for (const rating of [0, 6, 2.5, "5"]) {
            const res = await createReview("user2", {
                ...reviewData,
                rating,
            });

            expect(res).to.have.status(400);
        }
    });

    it("should reject empty review text", async () => {
        const res = await createReview("user2", {
            ...reviewData,
            text: "   ",
        });

        expect(res).to.have.status(400);
    });

    it("should reject self-reviews", async () => {
        const res = await createReview("user1");

        expect(res).to.have.status(400);
    });

    it("should reject reviews for nonexistent users", async () => {
        const res = await createReview("user2", {
            ...reviewData,
            targetUserId: "unknown",
        });

        expect(res).to.have.status(404);
    });

    it("should reject unauthenticated review creation", async () => {
        const res = await api()
            .post("/api/reviews")
            .send(reviewData);

        expect(res).to.have.status(401);
    });

});


describe("Received Reviews API", () => {

    it("should return reviews received by a user", async () => {
        expect(await createReview("user2")).to.have.status(201);
        expect(await createReview("user3")).to.have.status(201);

        const res = await api()
            .get("/api/users/user1/reviews/received");

        expect(res).to.have.status(200);
        expect(res.body).to.have.lengthOf(2);

        expect(res.body.every(
            review => review.targetUserId === "user1"
        )).to.equal(true);
    });

    it("should return an empty array for a user with no reviews", async () => {
        expect(await createReview()).to.have.status(201);

        const res = await api()
            .get("/api/users/user2/reviews/received");

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array").that.is.empty;
    });

    it("should return 404 for a nonexistent user", async () => {
        const res = await api()
            .get("/api/users/unknown/reviews/received");

        expect(res).to.have.status(404);
    });

});


describe("Submitted Reviews API", () => {

    it("should return reviews submitted by a user", async () => {
        expect(await createReview("user2")).to.have.status(201);
        expect(await createReview("user3")).to.have.status(201);

        const res = await api()
            .get("/api/users/user2/reviews/submitted");

        expect(res).to.have.status(200);
        expect(res.body).to.have.lengthOf(1);
        expect(res.body[0].authorUserId).to.equal("user2");
    });

    it("should return an empty array for a user with no submitted reviews", async () => {
        expect(await createReview()).to.have.status(201);

        const res = await api()
            .get("/api/users/user1/reviews/submitted");

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array").that.is.empty;
    });

    it("should return 404 for a nonexistent user", async () => {
        const res = await api()
            .get("/api/users/unknown/reviews/submitted");

        expect(res).to.have.status(404);
    });

});


describe("Personal Reviews API", () => {

    it("should return reviews received by the authenticated user", async () => {
        expect(await createReview()).to.have.status(201);

        const res = await api()
            .get("/api/users/me/reviews")
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(200);
        expect(res.body).to.have.lengthOf(1);
        expect(res.body[0].targetUserId).to.equal("user1");
    });

    it("should isolate personal reviews between users", async () => {
        expect(await createReview()).to.have.status(201);

        const res = await api()
            .get("/api/users/me/reviews")
            .set("Authorization", bearer("user2"));

        expect(res).to.have.status(200);
        expect(res.body).to.be.an("array").that.is.empty;
    });

    it("should reject unauthenticated requests", async () => {
        const res = await api()
            .get("/api/users/me/reviews");

        expect(res).to.have.status(401);
    });

});


describe("Like Reviews API", () => {

    let reviewId;

    beforeEach(async () => {
        const res = await createReview();

        expect(res).to.have.status(201);

        reviewId = res.body.id;
    });

    function likeReview(userId) {
        return api()
            .post(`/api/reviews/${reviewId}/like`)
            .set("Authorization", bearer(userId));
    }

    it("should like a review", async () => {
        const res = await likeReview("user1");

        expect(res).to.have.status(200);
        expect(res.body.likes).to.equal(1);
        expect(res.body.likedBy).to.include("user1");
    });

    it("should persist likes in MongoDB", async () => {
        expect(await likeReview("user1")).to.have.status(200);

        const saved = await Review.findById(reviewId);

        expect(saved.likes).to.equal(1);
        expect(saved.likedBy).to.deep.equal(["user1"]);
    });

    it("should prevent duplicate likes from the same user", async () => {
        expect(await likeReview("user1")).to.have.status(200);

        const res = await likeReview("user1");

        expect(res).to.have.status(200);
        expect(res.body.likes).to.equal(1);
        expect(res.body.likedBy).to.have.lengthOf(1);
    });

    it("should allow different users to like the same review", async () => {
        expect(await likeReview("user1")).to.have.status(200);

        const res = await likeReview("user3");

        expect(res).to.have.status(200);
        expect(res.body.likes).to.equal(2);
        expect(res.body.likedBy).to.have.members(["user1", "user3"]);
    });

    it("should prevent duplicate concurrent likes", async () => {
        const responses = await Promise.all([
            likeReview("user1"),
            likeReview("user1"),
            likeReview("user1"),
        ]);

        for (const res of responses) {
            expect(res).to.have.status(200);
        }

        const saved = await Review.findById(reviewId);

        expect(saved.likes).to.equal(1);
        expect(saved.likedBy).to.deep.equal(["user1"]);
    });

    it("should reject an invalid review ID", async () => {
        const res = await api()
            .post("/api/reviews/123/like")
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(400);
    });

    it("should return 404 for a nonexistent review", async () => {
        const res = await api()
            .post(`/api/reviews/${nonexistentId}/like`)
            .set("Authorization", bearer("user1"));

        expect(res).to.have.status(404);
    });

    it("should reject unauthenticated likes", async () => {
        const res = await api()
            .post(`/api/reviews/${reviewId}/like`);

        expect(res).to.have.status(401);
    });

});