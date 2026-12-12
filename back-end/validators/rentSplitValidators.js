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

const moneyPattern = /^\d+(\.\d{1,2})?$/;

const rentSplitValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer")
    .toInt(),

  body("totalRent")
    .trim()
    .matches(moneyPattern)
    .withMessage(
      "Total rent must be a positive number with at most two decimal places",
    )
    .bail()
    .custom((value) => Number(value) > 0)
    .withMessage("Total rent must be greater than zero")
    .toFloat(),

  body("shares")
    .optional()
    .isArray()
    .withMessage("Shares must be an array"),

  body("shares.*.memberId")
    .isInt({ min: 1 })
    .withMessage("Each rent share must have a positive integer memberId")
    .toInt(),

  body("shares.*.amount")
    .trim()
    .matches(moneyPattern)
    .withMessage(
      "Each rent share must be a non-negative amount with at most two decimal places",
    )
    .bail()
    .custom((value) => Number(value) >= 0)
    .withMessage("Each rent share must be a non-negative amount")
    .toFloat(),

  rejectValidationErrors,
];

module.exports = { rentSplitValidators };