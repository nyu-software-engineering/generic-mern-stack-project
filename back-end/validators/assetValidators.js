const fs = require("fs");
const { body, check, param, query, validationResult } = require("express-validator");
const householdMembers = require("../services/householdMembers");

const isLeapYear = (year) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (month, year) => {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
};

const checkDate = (value) => {
  const date = String(value ?? "").trim();
  if (date === "") return "Date purchased is required.";

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  if (!match) return "Enter the date as MM/DD/YYYY, e.g. 10/24/2026.";

  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = Number(match[3]);
  const today = new Date();
  const currentYear = today.getFullYear();

  if (month < 1 || month > 12) return "Month must be between 01 and 12.";
  if (year < 1 || year > currentYear) {
    return `Year must be between 0001 and ${currentYear}.`;
  }
  if (day < 1 || day > daysInMonth(month, year)) {
    return `That month only has ${daysInMonth(month, year)} days.`;
  }

  const entered = year * 10000 + month * 100 + day;
  const now =
    currentYear * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
  if (entered > now) return "Date purchased cannot be in the future.";

  return null;
};

const checkPaidBy = (value, memberList) => {
  const names = String(value ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter((n) => n !== "");
  if (names.length === 0)
    return { error: "Enter at least one person who paid." };

  const matched = [];
  const unknown = [];
  names.forEach((n) => {
    const lower = n.toLowerCase();
    const member = memberList.find(
      (m) =>
        m.first_name.toLowerCase() === lower ||
        `${m.first_name} ${m.last_name}`.toLowerCase() === lower,
    );
    if (member) matched.push(`${member.first_name} ${member.last_name}`);
    else unknown.push(n);
  });

  if (unknown.length > 0) {
    return { error: `Not a household member: ${unknown.join(", ")}.` };
  }
  return { names: matched };
};

const failIf = (message) => {
  if (message) throw new Error(message);
  return true;
};

const rejectAssetErrors = (req, res, next) => {
  const errors = {};
  for (const error of validationResult(req).array({ onlyFirstError: true })) {
    errors[error.path] = error.msg;
  }
  if (req.imageError) errors.image = req.imageError;

  if (Object.keys(errors).length === 0) return next();

  if (req.file) fs.unlink(req.file.path, () => {});
  return res.status(400).json({ status: "error", errors });
};

const assetFieldValidators = () => [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Asset name is required.")
    .bail()
    .isLength({ max: 100 })
    .withMessage("Asset name cannot exceed 100 characters."),

  body("price")
    .trim()
    .notEmpty()
    .withMessage("Price is required.")
    .bail()
    .not()
    .matches(/^-/)
    .withMessage("Price cannot be negative.")
    .bail()
    .matches(/^\d+(\.\d+)?$/)
    .withMessage("Price must be a number.")
    .bail()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage("Price can have at most two decimal places.")
    .toFloat(),

  body("date").custom((value) => failIf(checkDate(value))),

  body("description")
    .optional({ values: "falsy" })
    .trim()
    .isLength({ max: 200 })
    .withMessage("Description cannot exceed 200 characters."),
];

const createAssetValidators = [
  ...assetFieldValidators(),

  body("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer.")
    .toInt(),

  body("paidBy").custom(async (value, { req }) => {
    if (!Number.isInteger(req.body.householdId)) {
      if (String(value ?? "").trim() === "") {
        throw new Error("Enter at least one person who paid.");
      }
      return true;
    }
    
    const members = await householdMembers.loadHouseholdMembers(
      req.body.householdId,
    );
    
    const result = checkPaidBy(value, members);
    if (result.error) throw new Error(result.error);
    req.paidByNames = result.names; // the route saves these full names
    return true;
  }),

  rejectAssetErrors,
];

const updateAssetValidators = [
  ...assetFieldValidators(),

  body("paidBy").custom(async (value, { req }) => {
    const members = await householdMembers.loadHouseholdMembers(
      req.asset.householdId,
    );
    const result = checkPaidBy(value, members);
    if (result.error) throw new Error(result.error);
    req.paidByNames = result.names;
    return true;
  }),

  body("value")
    .optional({ values: "falsy" })
    .trim()
    .not()
    .matches(/^-/)
    .withMessage("Value cannot be negative.")
    .bail()
    .matches(/^\d+(\.\d{1,2})?$/)
    .withMessage("Value must be a number with at most two decimals.")
    .toFloat(),

  rejectAssetErrors,
];

const assetAccessValidators = [
  param("id").isMongoId().withMessage("Asset id is not valid."),
  check("memberId")
    .isInt({ min: 1 })
    .withMessage("memberId must be a positive integer.")
    .toInt(),
  rejectAssetErrors,
];

const listAssetValidators = [
  param("householdId")
    .isInt({ min: 1 })
    .withMessage("householdId must be a positive integer.")
    .toInt(),

  query("memberId")
    .isInt({ min: 1 })
    .withMessage("memberId must be a positive integer.")
    .toInt(),

  rejectAssetErrors,
];

module.exports = { createAssetValidators, listAssetValidators, assetAccessValidators, updateAssetValidators, checkDate, checkPaidBy };
