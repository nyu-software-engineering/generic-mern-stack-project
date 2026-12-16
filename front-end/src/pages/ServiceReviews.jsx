import { useEffect, useState, useRef } from "react"
import { useParams } from "react-router"
import axios from "axios"
import './Booking.css'
import './ServiceReview.css'

export default function ServiceReviews({ services, updateService }) {
    const {serviceId} = useParams()
    // remembers which listing the reviews belong to, so another listing's reviews never show while the new ones load
    const [loadedReviews, setLoadedReviews] = useState({ serviceId: null, reviews: null })
    const reviews = loadedReviews.serviceId === serviceId ? loadedReviews.reviews : null
    const alreadyReviewed = loadedReviews.serviceId === serviceId && loadedReviews.alreadyReviewed
    const [submitting, setSubmitting] = useState(false)
    const [visibleReviewCount, setVisibleReviewCount] = useState(5)
    const reviewFormRef = useRef(null)
    

    useEffect(() => {
        let ignore = false

        async function getReviews() {
            const url = `/api/services/${serviceId}/reviews`

            const [list, mine] = await Promise.all([
                axios.get(url),
                axios.get(`${url}/mine`)
            ])

            if (!ignore) {
                setLoadedReviews({
                    serviceId,
                    reviews: list.data,
                    alreadyReviewed: mine.data.alreadyReviewed
                })
            }
        }
        
        getReviews()
        return() => { ignore = true }
    }, [serviceId])

    const service = services.find(function (listing) {
        return String(listing.id) === serviceId
    })

    if (!service) return <p>Service not found.</p>

    async function reviewSubmit(event) {
        event.preventDefault()

        const form = event.currentTarget
        const rating = Number(form.elements.rating.value)
        const text = form.elements.reviewText.value.trim()
        if(!text) return

        const url = `/api/services/${serviceId}/reviews`
        setSubmitting(true)

        try {
            const response = await axios.post(url, {rating, text})
            updateService(service.id, response.data)
            form.reset()
            setLoadedReviews(previous => ({ ...previous, alreadyReviewed: true }))

            const refreshed = await axios.get(url)
            setLoadedReviews({ serviceId, reviews: refreshed.data, alreadyReviewed: true })
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="booking-content">

            <h1>Reviews</h1>

            {reviews === null && <p className="booking-note">Loading reviews…</p>}
            {reviews?.length === 0 && <p className="booking-note">No reviews yet.</p>}

            {reviews?.slice(0, visibleReviewCount).map(function (review) {
                return (
                    <article className="booking-card" key={review.id}>
                        <strong>{review.rating} / 5</strong>
                        <p>{review.text}</p>
                    </article>
                )
            })}
            {reviews && reviews.length > visibleReviewCount && (
                <button type="button" className="booking-button" onClick={() => setVisibleReviewCount(count => count + 5)}>
                    Load more
                </button>
            )}

            {alreadyReviewed && ( <p role="status">Thank you for your review!</p>)}

        {reviews !== null && !alreadyReviewed && (
            <>
                <form ref={reviewFormRef} className="booking-card" onSubmit={reviewSubmit}>
                    <h2>Leave a review</h2>

                    <label className="booking-form-field">
                        <span>Rating</span>
                        <input
                            className="booking-input"
                            name="rating"
                            min="1"
                            max="5"
                            step="0.01"
                            placeholder="e.g. 4.25"
                            required
                        />
                    </label>

                    <label className="booking-form-field">
                        <span>Your review</span>
                        <textarea className="booking-input" name="reviewText" rows={3} required />
                    </label>

                    <button className="booking-button primary" disabled={submitting}>
                        {submitting ? "Posting…" : "Post review"}
                    </button>
                </form>

                <button
                    type="button"
                    className="booking-button primary review-jump"
                    onClick={() => reviewFormRef.current?.scrollIntoView({ behavior: "smooth" })}
                >
                    Write a review
                </button>
            </>
        )}
        </div>
    )
}