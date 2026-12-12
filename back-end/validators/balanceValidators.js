const { param, validationResult } = require("express-validator");

const rejectBalanceErrors = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) return next();

  return res.status(400).json({
    error: result.array()[0].msg,
  });
};

const householdIdValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer")
    .toInt(),
  rejectBalanceErrors,
];

const memberBalanceValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer")
    .toInt(),

  param("memberId")
    .isInt({ min: 1 })
    .withMessage("memberId must be a positive integer")
    .toInt(),

  rejectBalanceErrors,
];

module.exports = {
  householdIdValidators,
  memberBalanceValidators,
};