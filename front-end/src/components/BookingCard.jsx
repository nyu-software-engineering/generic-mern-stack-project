import "./Card.css";
import { formatDate, formatTime } from "../shared_content/formatDates";

const numberOfNights = (checkInString, checkOutString) => {
  if (!checkInString || !checkOutString) return null;
  const [inYear, inMonth, inDay] = checkInString.split("-").map(Number);
  const [outYear, outMonth, outDay] = checkOutString.split("-").map(Number);

  const checkIn = new Date(inYear, inMonth - 1, inDay);
  const checkOut = new Date(outYear, outMonth - 1, outDay);

  return Math.round((checkOut - checkIn) / (1000 * 60 * 60 * 24));
};

const daysUntil = (dateString) => {
  if (!dateString) return null;
  const [year, month, day] = dateString.split("-").map(Number);
  const checkIn = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((checkIn - today) / (1000 * 60 * 60 * 24));
};

function BookingCard(props) {
  const days = daysUntil(props.checkIn);
  const daysUntilCheckout = daysUntil(props.checkOut);
  const isToday = days === 0 || daysUntilCheckout === 0;
  const nights = numberOfNights(props.checkIn, props.checkOut);
  return (
    <article
      className={`card card-no-image card-clickable card-row${isToday ? " card-today" : ""}`}
      onClick={props.onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(E) => {
        if (E.key === "Enter" || E.key === " ") {
          E.preventDefault();
          props.onClick();
        }
      }}
    >
      <div className="card-countdown">
        {isToday ? (
          <span className="card-countdown-label">
            {daysUntilCheckout === 0 ? "Check-out" : "Check-in"}
            <br />
            Today
          </span>
        ) : days === null ? (
          <span className="card-countdown-label">Date not set</span>
        ) : days < 0 ? (
          <span className="card-countdown-label">
            {daysUntilCheckout === null ? "Started" : daysUntilCheckout < 0 ? "Completed" : "Ongoing"}
          </span>
        ) : (
          <>
            <span className="card-countdown-number">{days}</span>
            <span className="card-countdown-label">
              {days === 1 ? "DAY" : "DAYS"}
            </span>
          </>
        )}
      </div>

      <div className="card-info">
        <div className="card-header">
          <h3 className="card-name">{props.name}</h3>
          <span className="card-nights">
            {nights} {nights === 1 ? "night" : "nights"}
          </span>
        </div>
        <div className="card-meta">
          {props.location && <span>{props.location}</span>}
        </div>
        <div className="card-dates">
          <div className="card-date">
            <strong>Check In</strong>
            <span>
              {formatDate(props.checkIn) || "Not set"}{" "}
              {formatTime(props.checkInTime)}
            </span>
          </div>
          <div className="card-date">
            <strong>Check Out</strong>
            <span>
              {formatDate(props.checkOut) || "Not set"}{" "}
              {formatTime(props.checkOutTime)}
            </span>
          </div>
        </div>
        {props.description && (
          <p className="card-description">{props.description}</p>
        )}
      </div>
    </article>
  );
}

export default BookingCard;
