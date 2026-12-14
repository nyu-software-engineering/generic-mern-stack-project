const { body, validationResult } = require("express-validator");

const NAME_MAX = 50;
const VENMO_PATTERN = /^@?[A-Za-z0-9_-]{5,30}$/;
const PHONE_PATTERN = /^\+?[0-9 ()-]{10,20}$/;

// the profile page shows one message, so send back the first problem as { error }
const rejectFirstError = (req, res, next) => {
  const result = validationResult(req);

  if (result.isEmpty()) {
    return next();
  }

  return res.status(400).json({ error: result.array()[0].msg });
};

const isEmptyOr = (check) => (value) => value === "" || check(value);

const updateProfileValidators = [
  body().custom((value) =>
    ["firstName", "lastName", "venmoHandle", "zelleHandle"].some(
      (field) => value && value[field] !== undefined,
    ),
  ).withMessage("Nothing to update"),

  body("firstName")
    .optional()
    .isString()
    .trim()
    .notEmpty()
    .withMessage("First name can't be empty")
    .bail()
    .isLength({ max: NAME_MAX })
    .withMessage(`First name must be ${NAME_MAX} characters or less`),

  body("lastName")
    .optional()
    .isString()
    .trim()
    .isLength({ max: NAME_MAX })
    .withMessage(`Last name must be ${NAME_MAX} characters or less`),

  body("venmoHandle")
    .optional()
    .isString()
    .trim()
    .custom(isEmptyOr((value) => VENMO_PATTERN.test(value)))
    .withMessage("Venmo username must be 5 to 30 letters, numbers, - or _"),

  body("zelleHandle")
    .optional()
    .isString()
    .trim()
    .custom(
      isEmptyOr(
        (value) =>
          PHONE_PATTERN.test(value) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      ),
    )
    .withMessage("Zelle must be an email address or a phone number"),

  rejectFirstError,
];

module.exports = { updateProfileValidators };
