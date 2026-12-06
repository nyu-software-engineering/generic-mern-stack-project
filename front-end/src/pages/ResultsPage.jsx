import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import HotelDetails from "../components/HotelDetails";
import GoogleMapsAttribution from "../components/GoogleMapsAttribution";
import HotelComparison from "../components/HotelComparison";
import "./Home&ResultsPage.css";



// this updat will make us to stay at home page afte clicking search while search results wil pop up

function HotelSearchResults({ query, comparisonOption }) {
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function searchHotels() {
      try {
        const params = new URLSearchParams({ q: query });
        const response = await fetch(`/api/hotels/search?${params}`, {
          signal: controller.signal,
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not search hotels.");
        if (!controller.signal.aborted) setHotels(data.hotels);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    const timer = setTimeout(searchHotels, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const hasGoogleResults = hotels.some((hotel) => hotel.source === "google");
  const attributions = Array.from(new Map(
    hotels.flatMap((hotel) => hotel.attributions ?? []).map((item) => [item.provider, item]),
  ).values());

  return (
    <section className="results-content" aria-labelledby="search-results-heading">
      <h2 id="search-results-heading" className="results-title">
        Search results for “{query}”
      </h2>

      {loading && <p role="status">Searching...</p>}
      {error && <p role="alert">{error}</p>}
      {hasGoogleResults ? (
        <div className="google-hotel-results">
          <ul>
            {hotels.map((hotel) => (
              <li key={hotel.id}>
                <Link to={`/hotel/${encodeURIComponent(hotel.id)}`}>
                  <strong>{hotel.name}</strong>
                  {hotel.location && <span>{hotel.location}</span>}
                </Link>
                {comparisonOption(hotel)}
              </li>
            ))}
          </ul>
          <GoogleMapsAttribution attributions={attributions} />
        </div>
      ) : hotels.map((hotel) => (
        <div key={hotel.id}>
          <HotelDetails hotel={hotel} />
          {comparisonOption(hotel)}
        </div>
      ))}
      {!loading && !error && hotels.length === 0 && <p>No hotels found.</p>}
    </section>
  );
}

export function HotelSearchAndComparison({ query, searchKey = query }) {
  return (
    <HotelComparison>
      {(comparisonOption) => query && (
        <HotelSearchResults key={searchKey} query={query} comparisonOption={comparisonOption} />
      )}
    </HotelComparison>
  );
}

export default function ResultsPage() {
  const [searchParams] = useSearchParams();
  const query = (searchParams.get("q") ?? "").trim();

  return (
    <main className="homepage results-page">
      <Link to="/">Back to home</Link>
      <HotelSearchAndComparison query={query} />
    </main>
  );
}
