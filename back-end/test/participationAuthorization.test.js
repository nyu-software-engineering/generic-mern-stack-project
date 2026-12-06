import { expect } from "chai";

import {
  forbidden,
  conflict,
  isResourceOwner,
  isConnectionParticipant,
  isEventHost,
  authorizeOwner,
  authorizeConnectionUpdate,
  authorizeDisconnect,
  authorizeGuestParticipation,
} from "../src/middleware/participationAuthorization.js";

describe("[Maurice] Participation and Connection Authorization", function () {
  const sender = "user-alex";
  const recipient = "user-jordan";
  const outsider = "user-sam";

  function createRequest(status = "pending") {
    return {
      senderId: sender,
      recipientId: recipient,
      status,
    };
  }

  describe("Resource ownership", function () {
    it("recognizes the resource owner", function () {
      expect(
        isResourceOwner(sender, sender)
      ).to.equal(true);
    });

    it("rejects cross-user ownership", function () {
      expect(
        isResourceOwner(sender, recipient)
      ).to.equal(false);
    });

    it("rejects missing identities", function () {
      expect(
        isResourceOwner(undefined, sender)
      ).to.equal(false);
    });

    it("rejects invalid matching identifiers", function () {
      expect(
        isResourceOwner("invalid", "invalid")
      ).to.equal(false);
    });

    it("authorizes access to owned resources", function () {
      expect(
        authorizeOwner(sender, sender, "Forbidden.")
      ).to.equal(null);
    });

    it("rejects access to another user's resources", function () {
      expect(
        authorizeOwner(sender, recipient, "Forbidden.")
      ).to.deep.equal({
        status: 403,
        code: "FORBIDDEN",
        message: "Forbidden.",
      });
    });
  });

  describe("Relationship participants", function () {
    it("recognizes the sender", function () {
      expect(
        isConnectionParticipant(createRequest(), sender)
      ).to.equal(true);
    });

    it("recognizes the recipient", function () {
      expect(
        isConnectionParticipant(createRequest(), recipient)
      ).to.equal(true);
    });

    it("rejects unrelated users", function () {
      expect(
        isConnectionParticipant(createRequest(), outsider)
      ).to.equal(false);
    });

    it("rejects missing relationships", function () {
      expect(
        isConnectionParticipant(null, sender)
      ).to.equal(false);
    });
  });

  describe("Connection request updates", function () {
    const permissions = [
      { status: "accepted", actor: sender, allowed: false },
      { status: "accepted", actor: recipient, allowed: true },
      { status: "accepted", actor: outsider, allowed: false },

      { status: "declined", actor: sender, allowed: false },
      { status: "declined", actor: recipient, allowed: true },
      { status: "declined", actor: outsider, allowed: false },

      { status: "cancelled", actor: sender, allowed: true },
      { status: "cancelled", actor: recipient, allowed: false },
      { status: "cancelled", actor: outsider, allowed: false },
    ];

    for (const { status, actor, allowed } of permissions) {
      it(
        `${allowed ? "allows" : "rejects"} ${actor} setting ${status}`,
        function () {
          const error = authorizeConnectionUpdate(
            createRequest(),
            actor,
            status
          );

          if (allowed) {
            expect(error).to.equal(null);
          } else {
            expect(error.status).to.equal(403);
            expect(error.code).to.equal("FORBIDDEN");
          }
        }
      );
    }

    it("rejects unsupported update statuses", function () {
      expect(
        authorizeConnectionUpdate(
          createRequest(),
          recipient,
          "disconnected"
        ).status
      ).to.equal(400);
    });

    it("returns 404 for missing requests", function () {
      expect(
        authorizeConnectionUpdate(
          null,
          recipient,
          "accepted"
        ).status
      ).to.equal(404);
    });

    for (const status of [
      "accepted",
      "declined",
      "cancelled",
      "disconnected",
    ]) {
      it(`rejects accepting a ${status} request`, function () {
        const error = authorizeConnectionUpdate(
          createRequest(status),
          recipient,
          "accepted"
        );

        expect(error.status).to.equal(409);
        expect(error.code).to.equal("INVALID_TRANSITION");
      });
    }

    it("checks permissions before status transitions", function () {
      const error = authorizeConnectionUpdate(
        createRequest("accepted"),
        outsider,
        "declined"
      );

      expect(error.status).to.equal(403);
    });
  });

  describe("Disconnect authorization", function () {
    it("allows the sender to disconnect", function () {
      expect(
        authorizeDisconnect(
          createRequest("accepted"),
          sender
        )
      ).to.equal(null);
    });

    it("allows the recipient to disconnect", function () {
      expect(
        authorizeDisconnect(
          createRequest("accepted"),
          recipient
        )
      ).to.equal(null);
    });

    it("rejects unrelated users", function () {
      expect(
        authorizeDisconnect(
          createRequest("accepted"),
          outsider
        ).status
      ).to.equal(403);
    });

    it("returns 404 for a missing connection", function () {
      expect(
        authorizeDisconnect(null, sender).status
      ).to.equal(404);
    });

    for (const status of [
      "pending",
      "declined",
      "cancelled",
      "disconnected",
    ]) {
      it(`rejects disconnecting a ${status} relationship`, function () {
        expect(
          authorizeDisconnect(
            createRequest(status),
            sender
          ).status
        ).to.equal(404);
      });
    }
  });

  describe("Event participation authorization", function () {
    const event = {
      organizerId: sender,
      status: "active",
    };

    it("recognizes the event host", function () {
      expect(isEventHost(event, sender)).to.equal(true);
    });

    it("distinguishes guests from hosts", function () {
      expect(isEventHost(event, recipient)).to.equal(false);
    });

    it("handles missing events", function () {
      expect(isEventHost(null, sender)).to.equal(false);
    });

    it("allows non-host participants", function () {
      expect(
        authorizeGuestParticipation(event, recipient)
      ).to.equal(null);
    });

    it("prevents host RSVP and leave operations", function () {
      const error = authorizeGuestParticipation(
        event,
        sender
      );

      expect(error.status).to.equal(403);
      expect(error.code).to.equal("ORGANIZER_CANNOT_RSVP");
    });

    it("rejects invalid participant identities", function () {
      expect(
        authorizeGuestParticipation(event, null).status
      ).to.equal(403);
    });

    it("returns 404 for missing events", function () {
      expect(
        authorizeGuestParticipation(null, sender).status
      ).to.equal(404);
    });

    it("permits guest authorization for leaving cancelled events", function () {
      expect(
        authorizeGuestParticipation(
          { ...event, status: "cancelled" },
          recipient
        )
      ).to.equal(null);
    });
  });

  describe("Authorization error objects", function () {
    it("creates consistent forbidden errors", function () {
      expect(forbidden("Access denied.")).to.deep.equal({
        status: 403,
        code: "FORBIDDEN",
        message: "Access denied.",
      });
    });

    it("creates consistent conflict errors", function () {
      expect(
        conflict("INVALID_TRANSITION", "Invalid transition.")
      ).to.deep.equal({
        status: 409,
        code: "INVALID_TRANSITION",
        message: "Invalid transition.",
      });
    });
  });
});