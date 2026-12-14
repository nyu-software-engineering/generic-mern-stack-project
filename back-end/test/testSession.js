export async function registerUser(base, email = 'demo@example.com', username = 'Demo User') {
  const response = await fetch(base + '/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, username, password: 'test-password' }),
  })
  if (response.status !== 201) throw new Error('Test registration failed')
  return response.headers.get('set-cookie').split(';')[0]
}
