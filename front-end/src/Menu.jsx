
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import './Menu.css'
import api from './api'

function Menu({ onLogout }) {
    const navigate = useNavigate()
    const location = useLocation()
    const closeMenu = () => navigate(location.state?.backgroundLocation ? -1 : '/home', { replace: !location.state?.backgroundLocation })
    const [menu, setMenu] = useState({ user: '', links: [] })
    const [error, setError] = useState('')

    useEffect(() => {
        const controller = new AbortController()
        api('/menu', { signal: controller.signal }).then(setMenu).catch((err) => {
            if (!controller.signal.aborted) setError(err.message)
        })
        return () => controller.abort()
    }, [])

    async function openLink(link) {
        if (link.path !== '/login') return navigate(link.path, { replace: true })
        try {
            await api('/auth/logout', { method: 'POST' })
        } catch (err) {
            if (err.status !== 401) {
                setError(err.message)
                return
            }
        }
        onLogout()
        navigate('/login', { replace: true })
    }

    return (
        <div className="menu-overlay">
            <div className="menu-panel">
                <button className="close-button" onClick={closeMenu}>
                    Close
                </button>

                <p className="menu-user">{menu.user}</p>

                {menu.links.map((link) => (
                    <button className="menu-link" key={link.path} onClick={() => openLink(link)}>
                        {link.label}
                    </button>
                ))}
                {error && <p role="alert">{error}</p>}
            </div>
        </div>
    )
}

export default Menu
