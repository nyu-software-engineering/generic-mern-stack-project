import { Link, useParams } from "react-router"
import { useEffect, useState } from "react"
import axios from "axios"
import './Booking.css'

export default function ServiceReviews({services}){
    const {serviceId} = useParams()
    const [reviews, setReviews] = useState(null)

    useEffect(() => {
        let ignore = false
        setReviews(null)

        async function getReviews(){
            const response = await axios.get(`/api/services/${serviceId}/reviews`)
            if (!ignore) setReviews(response.data)
        }
        
        getReviews()
        return() => { ignore = true }
    }, [serviceId])

    const service = services.find(function (listing) {
        return String(listing.id) === serviceId
    })

    if (!service) return <p>Service not found.</p>

    return (
        <div className="booking-content">
            <Link className="booking-button review-back" to={`/services/${service.id}`}>
                Back to service
            </Link>

            <h1>Reviews</h1>

            {reviews === null && <p className="booking-note">Loading reviews…</p>}
            {reviews?.length === 0 && <p className="booking-note">No reviews yet.</p>}

            {reviews?.map(function (review) {
                return (
                    <article className="booking-card" key={review.id}>
                        <strong>{review.rating} / 5</strong>
                        <p>{review.text}</p>
                    </article>
                )
            })}
        </div>
    )
}