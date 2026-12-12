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

const createRecurringBillValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer")
    .toInt(),

  body("name")
    .trim()
    .notEmpty()
    .withMessage("Bill name is required")
    .isLength({ max: 100 })
    .withMessage("Bill name must be 100 characters or fewer"),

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

  body("payerId")
    .isInt({ min: 1 })
    .withMessage("payerId must be a positive integer")
    .toInt(),

  body("frequency")
    .equals("monthly")
    .withMessage("Frequency must be monthly"),

  rejectValidationErrors,
];

module.exports = { createRecurringBillValidators };