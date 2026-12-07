import { body, validationResult } from "express-validator";

export function listingRules(isUpdate = false) {
    const rules = [
        body("title")
            .isString()
            .trim()
            .isLength({ min: 1, max: 100 }),

        body("location")
            .isString()
            .trim()
            .isLength({ min: 1, max: 200 }),

        body("price")
            .isFloat({ min: 0 })
            .toFloat(),

        body("startDate")
            .isISO8601(),

        body("endDate")
            .isISO8601(),

        body("description")
            .optional()
            .isString()
            .trim()
            .isLength({ max: 2000 }),

        body("photos")
            .isArray({ min: 1 }),

        body("photos.*")
            .isString()
            .trim()
            .notEmpty(),

        body("active")
            .optional()
            .isBoolean()
            .toBoolean(),
    ];

    return isUpdate
        ? rules.map(rule => rule.optional())
        : rules;
}

export function handleValidation(req, res, next) {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({
            error: "Invalid listing data.",
            details: errors.array(),
        });
    }

    next();
}