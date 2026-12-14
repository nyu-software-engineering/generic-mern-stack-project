export default async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  })
  if (response.status === 401 && !path.startsWith('/auth/')) {
    window.dispatchEvent(new Event('session-expired'))
  }
  let data = null
  if (response.status !== 204) {
    try {
      data = await response.json()
    } catch {
      if (response.ok) throw new Error('Invalid response from server.')
    }
  }
  if (!response.ok) {
    const error = new Error(data?.error || data?.message || 'Request failed.')
    error.status = response.status
    throw error
  }
  return data
}
