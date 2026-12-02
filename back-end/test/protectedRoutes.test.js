import { expect, use } from "chai";
import chaiHttp, { request } from "chai-http";
import jwt from "jsonwebtoken";
import app from "../app.js";
import { bearer } from "./helpers/auth.js";

use(chaiHttp);

const api = () => request.execute(app);

describe("JWT protection of the profile routes", () => {
    it("returns 401 without a token on protected routes", async () => {
        const routes = [
            ["get", "/api/users/me"],
            ["put", "/api/users/me"],
            ["put", "/api/users/me/verifications"],
            ["post", "/api/users/me/photo"],
            ["get", "/api/users/me/saved-listings"],
            ["post", "/api/users/me/payment-methods"],
        ];

        for (const [method, url] of routes) {
            const res = await api()[method](url);
            expect(res, `${method} ${url}`).to.have.status(401);
        }
    });

    it("returns 401 for a bad token", async () => {
        const secret = process.env.JWT_SECRET;
        const badTokens = [
            "Bearer not-a-jwt",
            `Bearer ${jwt.sign({ sub: "user1" }, "some-other-secret-value")}`,
            `Bearer ${jwt.sign({ sub: "user1" }, secret, { expiresIn: -10 })}`,
            jwt.sign({ sub: "user1" }, secret), // no "Bearer " prefix
        ];

        for (const header of badTokens) {
            const res = await api().get("/api/users/me").set("Authorization", header);
            expect(res, header).to.have.status(401);
        }
    });

    it("ignores the old x-user-id header", async () => {
        const alone = await api().get("/api/users/me").set("x-user-id", "user1");
        const withToken = await api()
            .get("/api/users/me")
            .set("Authorization", bearer("user2"))
            .set("x-user-id", "user1");

        expect(alone).to.have.status(401);
        expect(withToken.body.id).to.equal("user2");
    });

    it("leaves other features untouched (they still use x-user-id)", async () => {
        expect(await api().get("/api/listings")).to.have.status(200);
        expect(await api().get("/api/users/user1/reviews/received")).to.have.status(200);

        const convos = await api().get("/api/conversations").set("x-user-id", "user1");
        expect(convos).to.have.status(200);
    });
});
