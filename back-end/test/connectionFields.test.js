import { expect } from "chai";

import {
  connectionStatuses,
  activeConnectionStatuses,
  isValidConnectionTransition,
} from "../src/shared/connectionFields.js";

describe("[Maurice] Connection Status Transitions", function () {
  const allowedTransitions = {
    pending: ["accepted", "declined", "cancelled"],
    accepted: ["disconnected"],
    declined: [],
    cancelled: [],
    disconnected: [],
  };

  for (const currentStatus of connectionStatuses) {
    for (const nextStatus of connectionStatuses) {
      const allowed =
        allowedTransitions[currentStatus].includes(nextStatus);

      it(
        `${allowed ? "allows" : "rejects"} ${currentStatus} to ${nextStatus}`,
        function () {
          expect(
            isValidConnectionTransition(
              currentStatus,
              nextStatus
            )
          ).to.equal(allowed);
        }
      );
    }
  }

  it("rejects an unknown current status", function () {
    expect(
      isValidConnectionTransition("unknown", "accepted")
    ).to.equal(false);
  });

  it("rejects an unknown next status", function () {
    expect(
      isValidConnectionTransition("pending", "unknown")
    ).to.equal(false);
  });

  it("identifies only pending and accepted as active", function () {
    expect(activeConnectionStatuses).to.deep.equal([
      "pending",
      "accepted",
    ]);
  });
});