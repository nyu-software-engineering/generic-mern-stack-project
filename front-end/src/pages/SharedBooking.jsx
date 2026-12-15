import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { formatDate, formatTime } from "../shared_content/formatDates";
import "./SharedBooking.css";

function SharedBooking() {
  const { token } = useParams();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/shared/${token}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then(setBooking)
      .catch(() => setError("This link is invalid or has been removed."));
  }, [token]);

  if (error) {
    return (
      <main className="shared-page">
        <p className="shared-message">{error}</p>
      </main>
    );
  }
  if (!booking) {
    return (
      <main className="shared-page">
        <p className="shared-message">Loading...</p>
      </main>
    );
  }

  return (
    <main className="shared-page">
      <p className="shared-eyebrow">Someone shared a trip with you</p>

      <article className="shared-card">
        <h2 className="shared-name">{booking.name}</h2>
        {booking.location && (
          <p className="shared-location">{booking.location}</p>
        )}

        <div className="shared-dates">
          <div className="shared-date">
            <span className="shared-label">Check In</span>
            <span>{formatDate(booking.checkIn) || "Not set"}</span>
            <span className="shared-time">
              {formatTime(booking.checkInTime)}
            </span>
          </div>
          <div className="shared-date">
            <span className="shared-label">Check Out</span>
            <span>{formatDate(booking.checkOut) || "Not set"}</span>
            <span className="shared-time">
              {formatTime(booking.checkOutTime)}
            </span>
          </div>
        </div>

        {booking.roomType && (
          <p className="shared-room">
            <span className="shared-label">Room</span>
            {booking.roomType}
          </p>
        )}
      </article>
    </main>
  );
}

export default SharedBooking;
