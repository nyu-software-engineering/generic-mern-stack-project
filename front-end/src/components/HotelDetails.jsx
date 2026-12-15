import { Link } from "react-router-dom";
import "./Card.css";

export default function HotelDetails({ hotel }) {
  return (
    <article className="card card-no-image">
      <div className="card-info">
        <h3 className="card-name">
          <Link to={`/hotel/${hotel.id}`}>{hotel.name}</Link>
        </h3>
        <div className="card-meta">
          <span>{hotel.location}</span>
        </div>
        <p className="card-description">{hotel.description}</p>
      </div>
    </article>
  );
}
