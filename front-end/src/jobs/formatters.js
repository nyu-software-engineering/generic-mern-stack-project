export const WORK_ARRANGEMENTS = [
  { value: 'remote', label: 'Remote' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'on-site', label: 'On-site' },
]

export function formatWorkArrangement(value) {
  return WORK_ARRANGEMENTS.find((choice) => choice.value === value)?.label
}

export function formatJobLocation({ location, workArrangement, term }) {
  const arrangement = formatWorkArrangement(workArrangement) ?? 'Work arrangement not listed'
  return [location, arrangement, term].filter(Boolean).join(' · ')
}

export function formatJobDate(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  }).format(date)
}

export function formatSponsorship(value) {
  return value === true ? 'Sponsors visas'
    : value === false ? 'No visa sponsorship' : 'Sponsorship not listed'
}

export function formatMatchScore(score) {
  return score == null ? 'Match not available' : `${score}% match`
}

export function getApplicationHref(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}
