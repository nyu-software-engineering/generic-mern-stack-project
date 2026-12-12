const { param, validationResult } = require("express-validator");

// the manage members page shows one error message, so send back the first one
const rejectRoommateErrors = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({ error: result.array()[0].msg });
};

const removeRoommateValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer")
    .toInt(),

  param("memberId")
    .isInt({ min: 1 })
    .withMessage("memberId must be a positive integer")
    .toInt(),

  rejectRoommateErrors,
];

module.exports = { removeRoommateValidators };
