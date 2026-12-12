const { body, param, validationResult } = require("express-validator");

const rejectValidationErrors = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = {};

  for (const error of result.array()) {
    errors[error.path] = error.msg;
  }

  return res.status(400).json({ errors });
};

const householdIdValidator = param("householdId")
  .isInt({ min: 1 })
  .withMessage("householdId must be a positive integer")
  .toInt();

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

const createExpenseValidators = [
  householdIdValidator,

  body("name")
    .trim()
    .notEmpty()
    .withMessage("Expense name is required")
    .isLength({ max: 100 })
    .withMessage("Expense name must be 100 characters or fewer"),

  body("description")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 500 })
    .withMessage("Description must be 500 characters or fewer"),

  body("amount")
    .trim()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage(
      "Amount must be a positive number with at most two decimal places",
    )
    .bail()
    .custom((value) => Number(value) > 0)
    .withMessage("Amount must be greater than zero")
    .toFloat(),

    body("expenseType")
      .isIn(["one-time", "other"])
      .withMessage("Expense type must be One-time expense or Other"),

    ...recipientValidators,

  rejectValidationErrors,
];

const listExpenseValidators = [
  householdIdValidator,
  rejectValidationErrors,
];

const settleExpenseValidators = [
  householdIdValidator,

  param("expenseId")
    .isMongoId()
    .withMessage("expenseId must be a valid MongoDB ID"),

  rejectValidationErrors,
];

module.exports = {
  createExpenseValidators,
  listExpenseValidators,
  settleExpenseValidators,
};