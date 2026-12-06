import { useEffect, useState } from "react";
import GoogleMapsAttribution from "./GoogleMapsAttribution";

export default function HotelComparison({ children }) {
  const [saved, setSaved] = useState(null);
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadComparison() {
      try {
        const response = await fetch("/api/hotels/comparison", { signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load comparison.");

        const hotels = await Promise.all(data.hotelIds.map(async (id) => {
          try {
            const response = await fetch(`/api/hotels/${encodeURIComponent(id)}`, { signal });
            if (!response.ok) throw new Error("Hotel unavailable");
            const { hotel } = await response.json();
            return { ...hotel, id };
          } catch {
            return { id, name: "Hotel unavailable" };
          }
        }));

        if (!signal.aborted) {
          setSaved(data);
          setSelected(hotels);
        }
      } catch (error) {
        if (!signal.aborted) setStatus({ error: error.message });
      }
    }

    loadComparison();
    return () => controller.abort();
  }, []);

  function toggleHotel(hotel) {
    setStatus(null);
    setSelected((items) => items.some((item) => item.id === hotel.id)
      ? items.filter((item) => item.id !== hotel.id)
      : [...items, hotel]);
  }

  async function saveComparison() {
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/hotels/comparison", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hotelIds: selected.map((hotel) => hotel.id) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save comparison.");
      setSaved(data);
      setStatus({ message: "Comparison saved." });
    } catch (error) {
      setStatus({ error: error.message });
    } finally {
      setSaving(false);
    }
  }

  function comparisonOption(hotel) {
    if (!saved) return null;
    const checked = selected.some((item) => item.id === hotel.id);
    return (
      <label>
        <input
          type="checkbox"
          aria-label={`Compare ${hotel.name}`}
          checked={checked}
          disabled={saving || (!checked && selected.length >= saved.limit)}
          onChange={() => toggleHotel(hotel)}
        />
        Compare
      </label>
    );
  }

  const changed = saved && (
    selected.length !== saved.hotelIds.length ||
    selected.some((hotel, index) => hotel.id !== saved.hotelIds[index])
  );

  return (
    <>
      {children(comparisonOption)}
      {(selected.length > 0 || changed || status) && (
        <section aria-labelledby="hotel-comparison-heading">
          <h2 id="hotel-comparison-heading">Compare hotels</h2>
          {selected.length > 0 && (
            <table>
              <thead>
                <tr>
                  {selected.map((hotel) => <th key={hotel.id} scope="col">{hotel.name}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {selected.map((hotel) => (
                    <td key={hotel.id}>
                      {hotel.location && <p>{hotel.location}</p>}
                      {hotel.description && <p>{hotel.description}</p>}
                      {hotel.source === "google" && <GoogleMapsAttribution attributions={hotel.attributions} />}
                      <button
                        type="button"
                        aria-label={`Remove ${hotel.name} from comparison`}
                        disabled={saving}
                        onClick={() => toggleHotel(hotel)}
                      >
                        Remove
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
          {changed && (
            <button type="button" disabled={saving} onClick={saveComparison}>
              {saving ? "Saving..." : "Save comparison"}
            </button>
          )}
          {status?.error && <p role="alert">{status.error}</p>}
          {status?.message && <p role="status">{status.message}</p>}
        </section>
      )}
    </>
  );
}
