import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import './App.css'

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending) return

    setPending(true)
    setMessage('')
    setIsError(false)

    try {
      const response = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      const data = await response.json()

      setIsError(!response.ok)
      setMessage(
        data.message ||
        data.error ||
        (response.ok ? 'Request received.' : 'Request failed.')
      )
    } catch {
      setIsError(true)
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

        <form onSubmit={handleSubmit} aria-busy={pending}>
          <label htmlFor="reset-email">Email</label>

          <input
            id="reset-email"
            name="email"
            autoComplete="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email"
            required
          />

          <button type="submit" disabled={pending}>
            {pending ? 'Sending...' : 'Reset Password'}
          </button>
        </form>

        {message && (
          <p
            className={isError ? 'auth-error' : 'auth-success'}
            role={isError ? 'alert' : 'status'}
          >
            {message}
          </p>
        )}

        <p>
          <Link to="/login">Back to Sign In</Link>
        </p>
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
  const [isError, setIsError] = useState(false)
  const [pending, setPending] = useState(false)
  const [complete, setComplete] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending || !token || complete) return

    setMessage('')
    setIsError(false)

    if (password !== confirm) {
      setIsError(true)
      setMessage('Passwords do not match.')
      return
    }

    setPending(true)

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

      setIsError(!response.ok)
      setMessage(
        data.message ||
        data.error ||
        (response.ok ? 'Password updated.' : 'Request failed.')
      )

      if (response.ok) {
        setComplete(true)
        setPassword('')
        setConfirm('')
      }
    } catch {
      setIsError(true)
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

        {!token && (
          <p className="auth-error" role="alert">
            Invalid reset link.
          </p>
        )}

        {token && !complete && (
          <form onSubmit={handleSubmit} aria-busy={pending}>
            <label htmlFor="new-password">New Password</label>

            <input
              id="new-password"
              name="new-password"
              autoComplete="new-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />

            <label htmlFor="confirm-password">Confirm Password</label>

            <input
              id="confirm-password"
              name="confirm-password"
              autoComplete="new-password"
              type="password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              minLength={8}
              required
            />

            <button type="submit" disabled={pending}>
              {pending ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {message && (
          <p
            className={isError ? 'auth-error' : 'auth-success'}
            role={isError ? 'alert' : 'status'}
          >
            {message}
          </p>
        )}

        <p>
          <Link to="/login">Back to Sign In</Link>
        </p>
      </div>
    </div>
  )
}
