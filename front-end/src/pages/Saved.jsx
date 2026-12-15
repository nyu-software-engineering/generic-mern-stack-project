import EditSaved from "./EditSaved";
import "./Saved.css";
import { useState } from "react";
import { useSaved } from "../shared_content/SavedContent";
import Card from "../components/Card";
import { useCurBookings } from "../shared_content/SavedCurrentBookings";

function Saved() {
  {
    /* use the useState to load up the saved array from db when we get a db */
  }
  const { savedItems, loading, error, removeSaved, updateDescription } =
    useSaved();
  const { toggleBookingSaved, isBookingSaved } = useCurBookings();

  const [filterText, setFilterText] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const visibleItems = savedItems.filter((item) => {
    const hotelText = [item.name, item.location, item.date, item.description]
      .join(" ")
      .toLowerCase();
    const matchesSearch = hotelText.includes(filterText.toLowerCase());

    let matchesStatus = true;
    if (statusFilter === "been") {
      matchesStatus = item.visited === true;
    } else if (statusFilter === "want") {
      matchesStatus = item.visited !== true;
    }

    return matchesSearch && matchesStatus;
  });

  const [currentView, setCurrentView] = useState("noEdit");

  const [activeItemEdit, setActiveItemEdit] = useState(null);

  const handleEdit = (item) => {
    setCurrentView("edit");
    setActiveItemEdit(item);
  };

  const handleGoBack = () => {
    setCurrentView("noEdit");
    setActiveItemEdit(null);
  };

  {
    /*modify for data base later*/
  }
  const handleSave = async (id, newDescription, newImages, visited) => {
    try {
      await updateDescription(id, newDescription, newImages, visited);
      handleGoBack();
    } catch (err) {
      console.error(err.message);
    }
  };

  {
    /*modify for data base later*/
  }
  const handleDelete = async (id) => {
    if (!window.confirm("Delete this saved hotel?")) return;
    try {
      await removeSaved(id);
      handleGoBack();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBook = async (item) => {
    await toggleBookingSaved({
      id: item.id,
      name: item.name,
      location: item.location,
      description: item.description,
    });
  };

  const handleExport = () => {
    const hotels = savedItems.map(
      ({ id, name, location, date, description }) => ({
        id,
        name,
        location,
        date,
        description,
      }),
    );
    const file = new Blob([JSON.stringify(hotels, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "saved-hotels.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (currentView === "noEdit") {
    return (
      <div className="page-wrapper">
        <header className="saved-header">
          <div style={{ flex: 3 }}>
            <img
              src="/logo.png"
              alt="Hotel Planner"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </div>
          <div className="saved-header-info">
            <input
              id="saved-filter"
              className="saved-filter-input"
              type="text"
              placeholder="Name, location, date..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
            <select
              className="saved-filter-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All hotels</option>
              <option value="want">Want to go</option>
              <option value="been">Visited</option>
            </select>
          </div>
        </header>

        <h2>Saved Hotels</h2>
        <button
          type="button"
          onClick={handleExport}
          disabled={loading || !!error || savedItems.length === 0}
        >
          Export JSON
        </button>

        {loading ? (
          <p>Loading...</p>
        ) : error ? (
          <p>Couldn't load saved hotels: {error}</p>
        ) : savedItems.length === 0 ? (
          <p>You haven't saved any hotels yet!</p>
        ) : visibleItems.length === 0 ? (
          <p>No saved hotels match "{filterText}".</p>
        ) : (
          visibleItems.map((item) => (
            <Card
              imageSrc={item.imageSrc}
              key={item.id}
              description={item.description}
              location={item.location}
              date={item.date}
              name={item.name}
              Edit={() => handleEdit(item)}
            />
          ))
        )}

        <div className="list-end-spacer" />
      </div>
    );
  } else
    return (
      <EditSaved
        id={activeItemEdit.id}
        name={activeItemEdit.name}
        location={activeItemEdit.location}
        date={activeItemEdit.date}
        description={activeItemEdit.description}
        goBack={handleGoBack}
        onSave={handleSave}
        onDelete={handleDelete}
        onBook={() => handleBook(activeItemEdit)}
        isBooked={isBookingSaved(activeItemEdit.id)}
      />
    );
}

export default Saved;
