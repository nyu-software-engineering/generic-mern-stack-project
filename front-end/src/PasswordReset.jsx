
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import './App.css'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setMessage('')

    try {
      const response = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      const data = await response.json()
      setMessage(data.message || data.error || 'Request failed.')
    } catch {
      setMessage('Unable to connect to server.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="page">
      <div className="form-box">
        <h1>MapMaker</h1>
        <h2>Forgot Password?</h2>
        <p>Enter your email to reset your password.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="reset-email">Email</label>
          <input
            id="reset-email"
            autoComplete="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            required
          />
          <button type="submit" disabled={pending}>{pending ? 'Sending...' : 'Reset Password'}</button>
        </form>

        {message && <p role="status">{message}</p>}

        <p><Link to="/login">Back to Sign In</Link></p>
      </div>
    </div>
  )
}

export function ResetPassword() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [complete, setComplete] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending || !token) return

    if (password !== confirm) {
      setMessage('Passwords do not match.')
      return
    }

    setPending(true)
    setMessage('')
    try {
      const response = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword: password
        })
      })

      const data = await response.json()
      setMessage(data.message || data.error || 'Request failed.')

      if (response.ok) {
        setComplete(true)
      }
    } catch {
      setMessage('Unable to connect to server.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="page">
      <div className="form-box">
        <h1>MapMaker</h1>
        <h2>Create New Password</h2>

        {!token && <p>Invalid reset link.</p>}

        {token && !complete && (
          <form onSubmit={handleSubmit}>
            <label htmlFor="new-password">New Password</label>
            <input
              id="new-password"
              autoComplete="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />

            <label htmlFor="confirm-password">Confirm Password</label>
            <input
              id="confirm-password"
              autoComplete="new-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={8}
              required
            />

            <button type="submit" disabled={pending}>{pending ? 'Updating...' : 'Update Password'}</button>
          </form>
        )}

        {message && <p role="status">{message}</p>}

        <p><Link to="/login">Back to Sign In</Link></p>
      </div>
    </div>
  )
}