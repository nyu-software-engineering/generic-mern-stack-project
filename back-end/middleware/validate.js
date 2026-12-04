/*
 * Checking request data with express-validator before it goes into the database.
 *
 * Put validate(...) before your route handler with the rules for each field. If any rule fails,
 * the route never runs and the browser gets 400 { "error": "<the first rule's message>" }.
 *
 *   import { body } from 'express-validator'
 *   import { validate } from '../middleware/validate.js'
 *
 *   router.post(
 *     '/',
 *     validate(
 *       body('company').isString().trim().notEmpty().withMessage('Company is required'),
 *       body('dateApplied').isISO8601().withMessage('Enter the date you applied'),
 *       body('jobPostingUrl').optional({ values: 'falsy' }).isURL().withMessage('Enter a valid link'),
 *     ),
 *     async (req, res) => { ... req.body.company is checked and trimmed here ... },
 *   )
 *
 * Rules: https://express-validator.github.io/docs/api/validation-chain
 * Checking the type (isString, isBoolean, isArray, ...) also stops someone sending an object like
 * { "$gt": "" } where a value should be, which could otherwise change what a database query finds.
 */
import { validationResult } from 'express-validator'
import { httpError } from './errors.js'

/** Responds 400 with the first failed rule's message, or lets the request continue. */
function stopIfInvalid(req, res, next) {
  const errors = validationResult(req)
  if (errors.isEmpty()) return next()
  next(httpError(400, errors.array()[0].msg))
}

/** The rules to run, followed by the check. Express runs each one in order. */
export function validate(...rules) {
  return [...rules, stopIfInvalid]
}
