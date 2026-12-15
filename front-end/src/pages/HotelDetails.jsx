import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSaved } from "../shared_content/SavedContent";
import { useCurBookings } from "../shared_content/SavedCurrentBookings";
import GoogleMapsAttribution from "../components/GoogleMapsAttribution";
import "./HotelDetails.css";

function HotelDetails() {
  const { id } = useParams();

  const [result, setResult] = useState(null);

  const { isSaved, toggleSaved } = useSaved();
  const { curBookings, isBookingSaved, toggleBookingSaved } = useCurBookings();
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [checkInTime, setCheckInTime] = useState("");
  const [checkOutTime, setCheckOutTime] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadHotel() {
      try {
        const response = await fetch(`/api/hotels/${encodeURIComponent(id)}`, {
          signal,
        });

        const data = await response.json();
        if (!response.ok && response.status !== 404) {
          throw new Error(data.error || "Could not load hotel details.");
        }

        const hotel = response.ok ? data.hotel : null;
        if (!signal.aborted) setResult({ id, hotel });
      } catch (error) {
        if (!signal.aborted) {
          setResult({ id, error: error.message });
        }
      }
    }

    const timer = setTimeout(loadHotel, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [id]);

  if (!result || result.id !== id) {
    return <p role="status">Loading hotel...</p>;
  }

  if (result.error) {
    return <p role="alert">{result.error}</p>;
  }

  const { hotel } = result;

  if (!hotel) {
    return (
      <main className="hotel-details-page">
        <h2>Hotel not found</h2>
        <Link to="/results">Back to Search Results</Link>
      </main>
    );
  }

  function handleSave() {
    toggleSaved({
      id: hotel.id,
      name: hotel.name,
      location: hotel.location,
      description: hotel.description,
    });
  }

  function handleBookingSave() {

  if (!isBookingSaved(hotel.id) && (checkIn || checkOut)) {
     if (!checkIn || !checkOut || checkOut < checkIn) {
        alert("Check-out date cannot be before check-in date.");
        return;
     }
  }

    toggleBookingSaved({
      id: hotel.id,
      name: hotel.name,
      location: hotel.location,
      description: "",
      checkIn: checkIn,
      checkOut: checkOut,
      checkInTime: checkInTime,
      checkOutTime: checkOutTime,
    });
  }

  const saved = isSaved(hotel.id);
  const bookingSaved = isBookingSaved(hotel.id);
  const conflict = curBookings.find(
    (booking) =>
      checkIn && checkOut && checkIn < checkOut &&
      booking.checkIn && booking.checkOut && booking.checkIn < booking.checkOut &&
      checkIn < booking.checkOut && checkOut > booking.checkIn,
  );
  const bookingDateInputs = (
    <div className="booking-dates">
      <text>Enter Booking Times (Optional)</text>
      <label>
        Check in{" "}
        <input
          type="date"
          value={checkIn}
          max={checkOut || undefined}
          onChange={(e) => setCheckIn(e.target.value)}
        />
        <input
          type="time"
          value={checkInTime}
          onChange={(e) => setCheckInTime(e.target.value)}
        />
      </label>
      <label>
        Check out{" "}
        <input
          type="date"
          value={checkOut}
          min={checkIn || undefined}
          onChange={(e) => setCheckOut(e.target.value)}
        />
        <input
          type="time"
          value={checkOutTime}
          onChange={(e) => setCheckOutTime(e.target.value)}
        />
      </label>
      {conflict && (
        <p role="status">
          These dates overlap with your booking at {conflict.name}.
        </p>
      )}
    </div>
  );

  if (hotel.source === "google") {
    return (
      <main className="hotel-details-page">
        <header className="hotel-details-header">
          <Link to="/" className="back-button">
            Back
          </Link>
          <h1>Hotel Details</h1>
        </header>
        <section className="hotel-information">
          <h2>{hotel.name}</h2>
          {hotel.location && <p className="hotel-location">{hotel.location}</p>}
          <iframe
            title={hotel.name}
            width="100%"
            height="250"
            style={{ border: 0, borderRadius: "12px" }}
            loading="lazy"
            src={`https://maps.google.com/maps?q=${encodeURIComponent(`${hotel.name} ${hotel.location || ""}`)}&z=15&output=embed`}
          />
          <GoogleMapsAttribution attributions={hotel.attributions} />
          <button
            className={`hotel-save-button ${saved ? "is-saved" : ""}`}
            onClick={handleSave}
            type="button"
            aria-pressed={saved}
          >
            {saved ? "Saved — Click to Remove" : "Save Hotel"}
          </button>
          <button
            className={`hotel-save-button ${bookingSaved ? "is-booked" : ""}`}
            onClick={handleBookingSave}
            type="button"
          >
            {bookingSaved ? "Booked — Click to Remove" : "Book Hotel"}
          </button>
          {!bookingSaved && bookingDateInputs}
        </section>
      </main>
    );
  }

  return (
    <main className="hotel-details-page">
      <header className="hotel-details-header">
        <Link to="/" className="back-button">
          Back
        </Link>
        <h1>Hotel Details</h1>
      </header>

      <img
        className="hotel-main-image"
        src={hotel.imageSrc || "https://picsum.photos/400/225"}
        alt={`${hotel.name} hotel`}
      />

      <section className="hotel-information">
        <h2>{hotel.name}</h2>
        <p className="hotel-location">📍 {hotel.location}</p>
        <p className="hotel-rating">★ {hotel.rating} / 5</p>

        <h3>About this hotel</h3>
        <p className="hotel-description">{hotel.description}</p>

        <h3>Amenities</h3>
        <ul className="hotel-amenities">
          {hotel.amenities?.map((amenity) => (
            <li key={amenity}>{amenity}</li>
          ))}
        </ul>

        <button
          className={`hotel-save-button ${saved ? "is-saved" : ""}`}
          onClick={handleSave}
          type="button"
          aria-pressed={saved}
        >
          {saved ? "Saved — Click to Remove" : "Save Hotel"}
        </button>

        <button
          className={`hotel-save-button ${bookingSaved ? "is-booked" : ""}`}
          onClick={handleBookingSave}
          type="button"
        >
          {bookingSaved ? "Booked - Click to Remove" : "Book Hotel"}
        </button>
        {!bookingSaved && bookingDateInputs}
      </section>
    </main>
  );
}

export default HotelDetails;
