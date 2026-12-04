/*
 * Settings every model shares.
 */
import { newId } from '../utils/ids.js'

/**
 * The id field. Ids stay readable strings like "app-3f9c2a1b" (as in Sprint 2) instead of MongoDB's
 * default ObjectId, so the front-end, the mock data and the URLs don't change.
 *   _id: idField('app')
 */
export function idField(prefix) {
  return { type: String, default: () => newId(prefix) }
}

/**
 * How a document looks when a route sends it with res.json(): `_id` becomes `id` (the name the
 * front-end uses) and mongoose's internal `__v` is left out.
 */
export const toJSON = {
  versionKey: false,
  transform(doc, { _id, ...rest }) {
    return { id: _id, ...rest }
  },
}
