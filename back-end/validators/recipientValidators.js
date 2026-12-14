const { body } = require("express-validator");

const PERCENTAGE_PATTERN = /^(?:0|[1-9]\d?|100)(?:\.\d{1,2})?$/;

const toBasisPoints = (percentage) => {
  const normalized = String(percentage);

  if (!PERCENTAGE_PATTERN.test(normalized)) {
    return null;
  }

  const basisPoints = Math.round(Number(normalized) * 100);

  return basisPoints > 0 && basisPoints <= 10000
    ? basisPoints
    : null;
};

const recipientValidators = [
  body("recipientMode")
    .isIn(["all", "specific"])
    .withMessage("Choose all roommates or specific roommates"),

  body("recipientMemberIds").custom((value, { req }) => {
    if (req.body.recipientMode === "all") {
      if (value !== undefined) {
        throw new Error(
          "Specific roommate IDs must not be sent when all roommates are selected",
        );
      }

      return true;
    }

    if (!Array.isArray(value) || value.length === 0) {
      throw new Error("Choose at least one roommate");
    }

    const memberIds = value.map(Number);

    if (
      memberIds.some(
        (memberId) => !Number.isInteger(memberId) || memberId < 1,
      ) ||
      new Set(memberIds).size !== memberIds.length
    ) {
      throw new Error("Roommate selections must be unique positive IDs");
    }

    return true;
  }),

  body("splitMode")
    .optional()
    .isIn(["even", "custom"])
    .withMessage("Choose an even or custom percentage split"),

  body("recipientPercentages").custom((value, { req }) => {
    const splitMode = req.body.splitMode || "even";

    if (splitMode === "even") {
      if (value !== undefined) {
        throw new Error(
          "Custom percentages must not be sent for an even split",
        );
      }

      return true;
    }

    if (!Array.isArray(value) || value.length === 0) {
      throw new Error(
        "Provide a percentage for every roommate selected for a custom split",
      );
    }

    const memberIds = value.map((entry) => Number(entry.memberId));
    const percentages = value.map((entry) =>
      toBasisPoints(entry.percentage),
    );

    if (
      memberIds.some(
        (memberId) => !Number.isInteger(memberId) || memberId < 1,
      ) ||
      new Set(memberIds).size !== memberIds.length ||
      percentages.some((percentage) => percentage === null)
    ) {
      throw new Error(
        "Custom percentages must use unique roommate IDs and positive values with at most two decimal places",
      );
    }

    const totalBasisPoints = percentages.reduce(
      (total, percentage) => total + percentage,
      0,
    );

    if (totalBasisPoints !== 10000) {
      throw new Error("Custom percentages must total exactly 100%");
    }

    return true;
  }),
];

module.exports = { recipientValidators };