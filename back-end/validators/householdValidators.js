const { body, validationResult } = require("express-validator");

const MAX_NAME_LENGTH = 50;
const MAX_ADDRESS_LENGTH = 100;

const rejectHouseholdErrors = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = {};
  for (const error of result.array()) {
    if (!errors[error.path]) errors[error.path] = error.msg;
  }
  return res.status(400).json({ errors });
};

const createHouseholdValidators = [
  body("name")
    .trim()
    .notEmpty().withMessage("Household name is required")
    .isLength({ max: MAX_NAME_LENGTH })
    .withMessage(`Household name must be ${MAX_NAME_LENGTH} characters or less`),

  body("address")
    .trim()
    .notEmpty().withMessage("Address is required")
    .isLength({ max: MAX_ADDRESS_LENGTH })
    .withMessage(`Address must be ${MAX_ADDRESS_LENGTH} characters or less`),

  rejectHouseholdErrors,
];

const joinHouseholdValidators = [
  body("inviteCode")
    .trim()
    .notEmpty().withMessage("Please enter an invite code")
    .toUpperCase()
    .matches(/^[0-9A-F]{6}$/).withMessage("Invite codes are 6 letters and numbers"),

  rejectHouseholdErrors,
];

module.exports = { createHouseholdValidators, joinHouseholdValidators };