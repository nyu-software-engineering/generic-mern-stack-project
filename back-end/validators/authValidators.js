const { body, validationResult } = require("express-validator");

const MIN_PASSWORD_LENGTH = 8;

// Sends every validation problem back as { errors: { field: message } }, the shape the register page shows
const rejectValidationErrors = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  const errors = {};

  for (const error of result.array()) {
    if (!errors[error.path]) {
      errors[error.path] = error.msg;
    }
  }

  return res.status(400).json({ errors });
};

const registerValidators = [
  body("name").trim().notEmpty().withMessage("Name is required"),

  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .bail()
    .isEmail()
    .withMessage("Enter a valid email address")
    .toLowerCase(),

  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .bail()
    .isLength({ min: MIN_PASSWORD_LENGTH })
    .withMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`),

  body("confirmPassword")
    .custom((value, { req }) => value === req.body.password)
    .withMessage("Passwords do not match"),

  rejectValidationErrors,
];

// The login page shows one message, so login sends back the first problem as { error }
const rejectLoginErrors = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({ error: result.array()[0].msg });
};

const loginValidators = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email and password are required")
    .bail()
    .isEmail()
    .withMessage("Enter a valid email address")
    .toLowerCase(),

  body("password").notEmpty().withMessage("Email and password are required"),

  rejectLoginErrors,
];

module.exports = {
  registerValidators,
  loginValidators,
  rejectValidationErrors,
};
