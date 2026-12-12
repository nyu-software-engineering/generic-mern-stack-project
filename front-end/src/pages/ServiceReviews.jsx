import { Link, useParams } from "react-router"
import './Booking.css'

export default function ServiceReviews({services}){
    const {serviceId} = useParams()
    const service = services.find(function (listing) {
        return String(listing.id) === serviceId
    })

    if (!service) return <p>Service Not Found</p>

    return (
        <div className="booking-content">
            <h1>reviews</h1>
            <p>{service.title}</p>
            <Link to={`/services/${service.id}`}>Back to service</Link>
        </div>
    )
}