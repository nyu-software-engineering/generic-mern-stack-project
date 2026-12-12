const { body, param, validationResult } = require("express-validator");

// the settle page shows one error message, so send back the first one
const rejectPaymentErrors = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({ error: result.array()[0].msg });
};

const settlePaymentValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer")
    .toInt(),

  body("fromMemberId")
    .isInt({ min: 1 })
    .withMessage("Choose who is paying")
    .toInt(),

  body("toMemberId")
    .isInt({ min: 1 })
    .withMessage("Choose who is getting paid")
    .toInt()
    .custom((toMemberId, { req }) => toMemberId !== Number(req.body.fromMemberId))
    .withMessage("You cannot pay yourself"),

  body("amount")
    .isFloat({ gt: 0 })
    .withMessage("amount must be a positive number")
    .toFloat(),

  rejectPaymentErrors,
];

module.exports = { settlePaymentValidators };
