/*
 * Small helpers for ids and dates, shared by the models and the routes.
 */

/** A new unique id with a readable prefix, e.g. newId('app') -> "app-3f9c2a1b". */
export function newId(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`
}

/** Today's local date as "YYYY-MM-DD", the format every date in the data uses. */
export function todayString() {
  const now = new Date()
  const pad = (number) => String(number).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
