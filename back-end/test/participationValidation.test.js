import { expect } from "chai";

import {
  isValidUserId,
  isValidEventId,
  isValidRequestId,
  isValidMyEventsFilter,
  isValidRequestStatus,
  validateConnectionCreation,
  validateConnectionUpdate,
  validationError,
  sendError,
} from "../src/shared/participationValidation.js";

describe("[Maurice] Participation and Connection Validation", function () {
  const uuid = "550e8400-e29b-41d4-a716-446655440000";

  describe("Identifier validation", function () {
    const validators = [
      {
        name: "user",
        validate: isValidUserId,
        seedId: "user-alex",
        wrongId: "event-1",
      },
      {
        name: "event",
        validate: isValidEventId,
        seedId: "event-1",
        wrongId: "user-alex",
      },
      {
        name: "request",
        validate: isValidRequestId,
        seedId: "request-1",
        wrongId: "event-1",
      },
    ];

    for (const { name, validate, seedId, wrongId } of validators) {
      it(`accepts readable ${name} IDs`, function () {
        expect(validate(seedId)).to.equal(true);
      });

      it(`accepts UUID ${name} IDs`, function () {
        expect(validate(uuid)).to.equal(true);
      });

      it(`rejects incorrect ${name} ID prefixes`, function () {
        expect(validate(wrongId)).to.equal(false);
      });

      it(`rejects invalid ${name} identifiers`, function () {
        const invalidIds = [
          undefined,
          null,
          "",
          " ",
          123,
          {},
          [],
          "invalid-id",
          "507f1f77bcf86cd799439011",
          ` ${seedId}`,
          `${seedId} `,
          `${seedId}\n`,
        ];

        for (const id of invalidIds) {
          expect(validate(id)).to.equal(false);
        }
      });
    }
  });

  describe("My Events filters", function () {
    for (const type of [
      undefined,
      "",
      "joined",
      "hosting",
    ]) {
      it(`accepts filter ${String(type)}`, function () {
        expect(isValidMyEventsFilter(type)).to.equal(true);
      });
    }

    it("rejects unsupported filters", function () {
      for (const type of [
        "all",
        "cancelled",
        "JOINED",
        null,
        123,
        {},
        ["joined", "hosting"],
      ]) {
        expect(isValidMyEventsFilter(type)).to.equal(false);
      }
    });
  });

  describe("Connection request statuses", function () {
    for (const status of [
      "accepted",
      "declined",
      "cancelled",
    ]) {
      it(`accepts PATCH status ${status}`, function () {
        expect(isValidRequestStatus(status)).to.equal(true);
      });
    }

    it("rejects unsupported PATCH statuses", function () {
      for (const status of [
        "pending",
        "disconnected",
        "unknown",
        "ACCEPTED",
        undefined,
        null,
        {},
      ]) {
        expect(isValidRequestStatus(status)).to.equal(false);
      }
    });
  });

  describe("Connection creation", function () {
    it("accepts a valid recipient", function () {
      expect(
        validateConnectionCreation(
          { recipientId: "user-jordan" },
          "user-alex"
        )
      ).to.equal(null);
    });

    it("rejects missing recipient identifiers", function () {
      const error = validateConnectionCreation(
        {},
        "user-alex"
      );

      expect(error.status).to.equal(400);
      expect(error.code).to.equal("VALIDATION_ERROR");
    });

    it("rejects invalid recipient identifiers", function () {
      const error = validateConnectionCreation(
        { recipientId: 123 },
        "user-alex"
      );

      expect(error.status).to.equal(400);
    });

    it("rejects self-connections", function () {
      const error = validateConnectionCreation(
        { recipientId: "user-alex" },
        "user-alex"
      );

      expect(error).to.deep.equal({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "You cannot connect with yourself.",
      });
    });

    it("rejects missing request bodies", function () {
      const error = validateConnectionCreation(
        undefined,
        "user-alex"
      );

      expect(error.status).to.equal(400);
    });

    it("does not use a body-supplied sender as the actor", function () {
      const error = validateConnectionCreation(
        {
          senderId: "user-jordan",
          recipientId: "user-alex",
        },
        "user-alex"
      );

      expect(error.status).to.equal(400);
    });
  });

  describe("Connection updates", function () {
    it("accepts supported update statuses", function () {
      for (const status of [
        "accepted",
        "declined",
        "cancelled",
      ]) {
        expect(
          validateConnectionUpdate({ status })
        ).to.equal(null);
      }
    });

    it("rejects missing statuses", function () {
      expect(
        validateConnectionUpdate({}).status
      ).to.equal(400);
    });

    it("rejects disconnect through PATCH", function () {
      expect(
        validateConnectionUpdate({
          status: "disconnected",
        }).status
      ).to.equal(400);
    });

    it("rejects a missing update body", function () {
      expect(
        validateConnectionUpdate(undefined).status
      ).to.equal(400);
    });
  });

  describe("Shared error responses", function () {
    it("creates a consistent validation error", function () {
      expect(
        validationError("Invalid input.")
      ).to.deep.equal({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Invalid input.",
      });
    });

    it("returns the shared HTTP error format", function () {
      const response = {
        statusCode: null,
        body: null,

        status(code) {
          this.statusCode = code;
          return this;
        },

        json(body) {
          this.body = body;
          return this;
        },
      };

      sendError(
        response,
        403,
        "FORBIDDEN",
        "Access denied."
      );

      expect(response.statusCode).to.equal(403);

      expect(response.body).to.deep.equal({
        error: {
          code: "FORBIDDEN",
          message: "Access denied.",
        },
      });
    });
  });
});