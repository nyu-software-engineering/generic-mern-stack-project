const { body } = require("express-validator");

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
];

module.exports = { recipientValidators };