
import { Link, useParams } from 'react-router'
import './Booking.css'
import ServiceCard from './ServiceCard'

export default function ServiceDetails({ services, profile }) {
  const { serviceId } = useParams()
  const service = services.find(s => String(s.id) === serviceId)
  if (!service) return <p>Service not found.</p>

  const isOwnService = profile?.id != null && String(profile.id) === String(service.userId)

  const similarServices = services.filter(function (listing) {
      return listing.id !== service.id && listing.category === service.category && listing.status === 'Active'
    }
  ).slice(0,3)
  return <div className="booking-content">
    <h1>{service.title}</h1><h2>${service.price} / {service.priceUnit}</h2>
    <p><Link to={`/providers/${service.userId}`}>{service.provider}</Link> · {service.category}</p>
    <p className="booking-note">
      {service.numReviews > 0 && typeof service.rating === 'number'
        ? `${Number(service.rating.toFixed(2))} / 5 · ${service.numReviews} ${service.numReviews === 1 ? 'review' : 'reviews'}`
        : 'No reviews yet'}
    </p>
    <img className="booking-hero" src={service.workSample || `https://picsum.photos/seed/${service.id}/900/550`} alt={service.title} />
    <h2>About this service</h2><p>{service.description || `${service.title} offered by ${service.provider}.`}</p>
    <h2>Availability</h2><p>Contact the provider to confirm availability.</p>
    <Link className='booking-button' to={`/services/${service.id}/reviews`}>View Reviews</Link>
    {profile && (isOwnService
      ? <p className="booking-note">You cannot book your own service.</p>
      : <Link className="booking-button primary" to={`/services/${service.id}/request`}>Request booking</Link>
    )}
    {similarServices.length > 0 && (
      <section>
        <h2>
          Similar Services
        </h2>
        {similarServices.map(function (listing){
            return <ServiceCard key={listing.id} details={listing} />
        })}
      </section>
    )}
  </div>
}
