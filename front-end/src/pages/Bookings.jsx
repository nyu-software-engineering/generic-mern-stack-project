import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import Header from './Header'
import './Booking.css'

export default function Bookings({ bookings, services = [] }) {
  const location = useLocation()
  const navigate = useNavigate()
  const message = location.state?.message
  const [period, setPeriod] = useState(location.state?.period === 'past' ? 'past' : 'upcoming')
  // read the clock once when the page opens, so re-renders don't move bookings between upcoming and past
  const [now] = useState(() => new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date()).replace(' ', 'T'))
  const isUpcoming = b => ['requested', 'confirmed'].includes(b.status) && `${b.date}T${b.time}` > now
  const visible = bookings.filter(b => period === 'upcoming' ? isUpcoming(b) : !isUpcoming(b))
  return (
  <>
  <Header />
  <div className="booking-content">
    <h1>Manage bookings</h1>
    {message && <div className="booking-success" role="status">
      <span>{message}</span>
      <button type="button" className="booking-success-close" aria-label="Dismiss message" onClick={() => navigate(location.pathname, { replace: true, state: null })}>×</button>
    </div>}
    <div className="booking-switch"><button className="booking-button" onClick={() => setPeriod('upcoming')}>Upcoming</button><button className="booking-button" onClick={() => setPeriod('past')}>Past</button></div>
    <h2>{period === 'upcoming' ? 'Upcoming bookings' : 'Past bookings'}</h2>
    {visible.length === 0 && <p>No bookings yet.</p>}
    {visible.map(b => {
      const service = services.find(s => String(s.id) === b.serviceId)
      return <div className="booking-card" key={b.id}>
        <strong>{b.status}</strong><p>{service?.title || 'Service'} · {service?.provider}</p>
        <p>{b.date} · {b.time}</p>
        <Link className="booking-button" to={`/bookings/${b.id}`}>View booking</Link>
      </div>
    })}
  </div>
  </>
  )
}
