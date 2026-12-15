import { validationResult } from 'express-validator';

//check for errors in the data being sent before running the routes (stuff in app.js)
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
  }
  return next();
};

export {validate};