import "./Card.css";

const formatDate = (dateString) => {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {//change to be based on diff location later??
    month: "numeric",
    day: "numeric",
    year: "numeric",
  });
};

const formatTime = (timeString) => {
  if (!timeString) return "";
  const [hours, minutes] = timeString.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-US", {//change to be based on diff location later??
    hour: "numeric",
    minute: "2-digit",
  });
};

function BookingCard(props) {
  return (
    <article className="card card-no-image">
      <div className="card-info">
        <div className="card-header">
          <h3 className="card-name">{props.name}</h3>
          <button className="Saved-EditBtn card-header-btn" onClick={props.Edit}>
            Edit
          </button>
        </div>
        <div className="card-meta">
          {props.location && <span>{props.location}</span>}
        </div>
        <div><strong>Check in:</strong> {formatDate(props.checkIn) || "Not set"} {formatTime(props.checkInTime)}</div>
        <div><strong>Check out:</strong> {formatDate(props.checkOut) || "Not set"} {formatTime(props.checkOutTime)}</div>
        {props.description && <p className="card-description">{props.description}</p>}
      </div>
    </article>
  );
}

export default BookingCard;
