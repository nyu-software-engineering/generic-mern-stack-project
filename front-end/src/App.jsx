
import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useNavigate, useLocation } from 'react-router-dom'
import './App.css'
import MyMaps from './MyMaps'
import MapEditor from './Map-Editor'
import Home from './Home'
import Menu from './Menu'
import AiChat from './AiChat'
import MapSearch from './MapSearch'
import api from './api'
import EditorProvider from './map-editor/EditorProvider'
import { StylePage, EditTextPage, SourcesPage } from './map-editor/EditorScreens'
import { ForgotPassword, ResetPassword } from './PasswordReset'

function AuthPage({ isRegister, onLogin }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    setError('')
    setSubmitting(true)

    try {
      const user = await api('/auth/' + (isRegister ? 'register' : 'login'), {
        method: 'POST',
        body: Object.fromEntries(new FormData(event.currentTarget))
      })

      onLogin(user)
      navigate('/home', { replace: true })
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="page">
      <div className="form-box">
        <h1>MapMaker</h1>

        <p className="tagline">
          Create, customize, and share your maps.
        </p>

        <h2>{isRegister ? 'Create an Account' : 'Welcome Back!'}</h2>

        <p className="description">
          {isRegister
            ? 'Get started by creating your account.'
            : 'Sign in to continue creating maps.'}
        </p>

        <form onSubmit={handleSubmit} aria-busy={submitting}>
          {isRegister && (
            <div>
              <label htmlFor="username">Username</label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                placeholder="Enter your username"
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              required
            />
          </div>

          <div>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              placeholder="Enter your password"
              minLength={8}
              required
            />
          </div>

          <button type="submit" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : isRegister
                ? 'Register'
                : 'Sign In'}
          </button>
        </form>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        {!isRegister && (
          <p>
            <Link to="/forgot-password">Forgot password?</Link>
          </p>
        )}

        <p>
          {isRegister
            ? 'Already have an account?'
            : "Don't have an account?"}
        </p>

        <Link
          className="switch-button"
          to={isRegister ? '/login' : '/register'}
        >
          {isRegister ? 'Sign In' : 'Register'}
        </Link>
      </div>
    </div>
  )
}

function MapRoutes({
  maps,
  createMap,
  chooseMap,
  renameMap,
  deleteMap,
  duplicateMap,
  shareMap,
  mapError,
  onLogout
}) {
  const location = useLocation()
  const backgroundLocation = location.state?.backgroundLocation

  return (
    <>
      <Routes location={backgroundLocation || location}>
        <Route path="/home" element={<Home onCreateMap={createMap} />} />
        <Route
          path="/search"
          element={
            <MapSearch
              onChooseMap={chooseMap}
              onCreateMap={createMap}
            />
          }
        />
        <Route path="/menu" element={<Menu onLogout={onLogout} />} />
        <Route
          path="/MyMaps"
          element={
            <MyMaps
              maps={maps}
              onCreateMap={createMap}
              onDeleteMap={deleteMap}
              onDuplicateMap={duplicateMap}
              onshareMap={shareMap}
              mapError={mapError}
            />
          }
        />
        <Route path="/chat" element={<AiChat />} />
        <Route
          path="/Map-Editor"
          element={<MapEditor onRenameMap={renameMap} />}
        />
        <Route path="/style" element={<StylePage />} />
        <Route
          path="/edit-text"
          element={<EditTextPage onRenameMap={renameMap} />}
        />
        <Route path="/source" element={<SourcesPage />} />
        <Route path="/sources" element={<SourcesPage />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>

      {backgroundLocation && (
        <Routes>
          <Route
            path="/menu"
            element={<Menu onLogout={onLogout} />}
          />
        </Routes>
      )}
    </>
  )
}

function SignedInApp({ onLogout }) {
  const [maps, setMaps] = useState([])
  const [mapError, setMapError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    api('/maps', { signal: controller.signal })
      .then(setMaps)
      .catch((err) => {
        if (!controller.signal.aborted) {
          setMapError(err.message)
        }
      })

    return () => controller.abort()
  }, [])

  async function createMap(name) {
    const map = await api('/maps', {
      method: 'POST',
      body: { name: name.trim() || 'Untitled Map' }
    })

    setMaps((existing) => [map, ...existing])
    return map
  }

  async function chooseMap(template) {
    const map = await api('/maps', {
      method: 'POST',
      body: {
        name: template.title,
        selectedCountries: template.selectedCountries,
        styleId: template.styleId,
        answerId: template.answerId
      }
    })

    setMaps((existing) => [map, ...existing])
    return map
  }

  function renameMap(number, name) {
    if (!Number.isSafeInteger(number)) return

    setMaps((existing) =>
      existing.map((map) =>
        map.number === number ? { ...map, name } : map
      )
    )
  }

  async function deleteMap(number) {
    await api('/maps/' + number, { method: 'DELETE' })

    setMaps((existing) =>
      existing.filter((map) => map.number !== number)
    )
  }

  async function duplicateMap(number) {
    const map = await api('/maps/' + number + '/duplicate', {
      method: 'POST'
    })

    setMaps((existing) => [map, ...existing])
    return map
  }

  async function shareMap(number, email) {
    const updatedMap = await api('/maps/' + number + '/share', {
      method: 'POST',
      body: { email }
    })

    setMaps((existing) =>
      existing.map((map) =>
        map.number === number ? updatedMap : map
      )
    )

    return updatedMap
  }

  return (
    <EditorProvider>
      <MapRoutes
        maps={maps}
        createMap={createMap}
        chooseMap={chooseMap}
        renameMap={renameMap}
        deleteMap={deleteMap}
        duplicateMap={duplicateMap}
        shareMap={shareMap}
        mapError={mapError}
        onLogout={onLogout}
      />
    </EditorProvider>
  )
}

function App() {
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    const controller = new AbortController()
    const expireSession = () => setUser(null)

    window.addEventListener('session-expired', expireSession)

    api('/auth/me', { signal: controller.signal })
      .then(setUser)
      .catch(() => {
        if (!controller.signal.aborted) setUser(null)
      })

    return () => {
      controller.abort()
      window.removeEventListener('session-expired', expireSession)
    }
  }, [])

  if (user === undefined) return <p>Loading...</p>

  return (
    <Router>
      {user ? (
        <SignedInApp
          key={user.id}
          onLogout={() => setUser(null)}
        />
      ) : (
        <Routes>
          <Route
            path="/"
            element={<AuthPage isRegister={false} onLogin={setUser} />}
          />
          <Route
            path="/login"
            element={<AuthPage isRegister={false} onLogin={setUser} />}
          />
          <Route
            path="/register"
            element={<AuthPage isRegister={true} onLogin={setUser} />}
          />
          <Route
            path="/forgot-password"
            element={<ForgotPassword />}
          />
          <Route
            path="/reset-password"
            element={<ResetPassword />}
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      )}
    </Router>
  )
}

export default App