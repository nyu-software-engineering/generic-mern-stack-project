import { expect } from "chai";
import ConnectionRequest from "../src/models/ConnectionRequest.js";

import {
  createPairKey,
  connectionStatuses,
  isValidConnectionTransition,
} from "../src/shared/connectionFields.js";

describe("[Maurice] Connection Request Model", function () {
  function createRequest(overrides = {}) {
    return new ConnectionRequest({
      senderId: "user-alex",
      recipientId: "user-jordan",
      ...overrides,
    });
  }

  describe("Schema and defaults", function () {
    it("creates a valid connection request", async function () {
      const request = createRequest();

      await request.validate();

      expect(request.senderId).to.equal("user-alex");
      expect(request.recipientId).to.equal("user-jordan");
    });

    it("generates a string UUID", function () {
      const request = createRequest();

      expect(request._id).to.match(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      );
    });

    it("generates distinct request IDs", function () {
      const first = createRequest();
      const second = createRequest();

      expect(first._id).to.not.equal(second._id);
    });

    it("defaults to pending status", function () {
      expect(createRequest().status).to.equal("pending");
    });

    it("preserves explicit seed IDs", function () {
      const request = createRequest({
        _id: "request-1",
      });

      expect(request._id).to.equal("request-1");
    });

    it("uses the agreed collection name", function () {
      expect(ConnectionRequest.collection.name)
        .to.equal("connectionRequests");
    });

    it("references the shared User model", function () {
      expect(ConnectionRequest.schema.path("senderId").options.ref)
        .to.equal("User");

      expect(ConnectionRequest.schema.path("recipientId").options.ref)
        .to.equal("User");
    });
  });

  describe("Validation", function () {
    async function expectInvalid(request, field) {
      let validationError;

      try {
        await request.validate();
      } catch (error) {
        validationError = error;
      }

      expect(validationError).to.exist;
      expect(validationError.errors).to.have.property(field);
    }

    it("rejects a missing sender", async function () {
      await expectInvalid(
        createRequest({ senderId: undefined }),
        "senderId"
      );
    });

    it("rejects a missing recipient", async function () {
      await expectInvalid(
        createRequest({ recipientId: undefined }),
        "recipientId"
      );
    });

    it("rejects blank user identifiers", async function () {
      await expectInvalid(
        createRequest({ recipientId: "   " }),
        "recipientId"
      );
    });

    it("rejects self-connections", async function () {
      await expectInvalid(
        createRequest({ recipientId: "user-alex" }),
        "recipientId"
      );
    });

    it("rejects unsupported statuses", async function () {
      await expectInvalid(
        createRequest({ status: "unknown" }),
        "status"
      );
    });

    it("supports all five relationship statuses", async function () {
      for (const status of connectionStatuses) {
        const request = createRequest({ status });

        await request.validate();

        expect(request.status).to.equal(status);
      }
    });

    it("declares relationship identifiers immutable", function () {
      for (const field of [
        "senderId",
        "recipientId",
        "pairKey",
      ]) {
        expect(
          ConnectionRequest.schema.path(field).options.immutable
        ).to.equal(true);
      }
    });
  });

  describe("Canonical pair identifiers", function () {
    it("generates a canonical pair key", async function () {
      const request = createRequest();

      await request.validate();

      expect(request.pairKey)
        .to.equal("user-alex:user-jordan");
    });

    it("generates the same key for reverse requests", async function () {
      const first = createRequest();

      const second = createRequest({
        senderId: "user-jordan",
        recipientId: "user-alex",
      });

      await first.validate();
      await second.validate();

      expect(first.pairKey).to.equal(second.pairKey);
    });

    it("generates different keys for different pairs", function () {
      const first = createPairKey("user-alex", "user-jordan");
      const second = createPairKey("user-alex", "user-sam");

      expect(first).to.not.equal(second);
    });

    it("replaces a supplied incorrect pair key", async function () {
      const request = createRequest({
        pairKey: "incorrect-key",
      });

      await request.validate();

      expect(request.pairKey)
        .to.equal("user-alex:user-jordan");
    });

    it("rejects identifiers containing the pair separator", function () {
      expect(() =>
        createPairKey("user:alex", "user-jordan")
      ).to.throw();
    });

    it("rejects non-string identifiers", function () {
      expect(() =>
        createPairKey(123, "user-jordan")
      ).to.throw();
    });

    it("rejects identifiers with surrounding whitespace", function () {
      expect(() =>
        createPairKey(" user-alex ", "user-jordan")
      ).to.throw();
    });
  });

  describe("Database indexes", function () {
    const indexes = ConnectionRequest.schema.indexes();

    it("declares an incoming request index", function () {
      expect(indexes.some(([fields]) =>
        fields.recipientId === 1 && fields.status === 1
      )).to.equal(true);
    });

    it("declares an outgoing request index", function () {
      expect(indexes.some(([fields]) =>
        fields.senderId === 1 && fields.status === 1
      )).to.equal(true);
    });

    it("declares a unique canonical pair index", function () {
      const index = indexes.find(([fields]) =>
        fields.pairKey === 1
      );

      expect(index).to.exist;
      expect(index[1].unique).to.equal(true);
    });

    it("restricts uniqueness to active relationships", function () {
      const index = indexes.find(([fields]) =>
        fields.pairKey === 1
      );

      expect(index[1].partialFilterExpression)
        .to.deep.equal({
          status: {
            $in: ["pending", "accepted"],
          },
        });
    });
  });

  describe("Public serialization", function () {
    it("preserves the existing API response format", async function () {
      const request = createRequest();

      await request.validate();

      expect(request.toJSON()).to.deep.equal({
        id: request._id,
        senderId: "user-alex",
        recipientId: "user-jordan",
        status: "pending",
      });
    });

    it("does not expose internal database fields", async function () {
      const request = createRequest();

      await request.validate();

      const response = request.toJSON();

      expect(response).to.not.have.property("_id");
      expect(response).to.not.have.property("__v");
      expect(response).to.not.have.property("pairKey");
    });
  });
});