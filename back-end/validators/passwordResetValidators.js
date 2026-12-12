const { body, validationResult } = require("express-validator");

const MIN_PASSWORD_LENGTH = 8;

// the forgot and reset password pages show one message, so send back the first problem as { error }
const rejectFirstError = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({ error: result.array()[0].msg });
};

const forgotPasswordValidators = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email is required")
    .bail()
    .isEmail()
    .withMessage("Enter a valid email address")
    .toLowerCase(),

  rejectFirstError,
];

const resetPasswordValidators = [
  body("token")
    .trim()
    .notEmpty()
    .withMessage("This reset link is invalid or has expired. Ask for a new one."),

  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .bail()
    .isLength({ min: MIN_PASSWORD_LENGTH })
    .withMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`),

  body("confirmPassword")
    .custom((value, { req }) => value === req.body.password)
    .withMessage("Passwords do not match"),

  rejectFirstError,
];

module.exports = { forgotPasswordValidators, resetPasswordValidators };
